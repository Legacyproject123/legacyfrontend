import React, { useState, useEffect, useRef, useCallback } from "react";
import "./home.css";
import axios from "axios";
import PostCard from "./PostCard";

import { useNavigate } from "react-router-dom";
import UserAvatar from "../Common/UserAvatar";
import {
  BadgeCheckTintedIcon as VerifiedIcon,
  StarSolidIcon as StarIcon,
  PlusIcon as AddRoundedIcon,
} from "../Common/icons";
import FanFavoriteBanner from "./FanFavoriteBanner";

import { useMode } from "../Context/modeContext";
import { useAuth } from "../Context/AuthContext";
import HomeHero from "./HomeHero";
import CreatePostModal from "../Post/Post";
import { API_URL } from "../Authentication/Authentication";

// ─────────────────────────────────────────────────────────────────────────────
//  FEED CACHE
//  A plain object that lives outside the component so it survives navigation.
//  When you go to a profile and come back, the feed is still in memory —
//  no re-fetch needed.
//
//  Shape: { posts: [], page: number, hasMore: boolean, timestamp: number }
//  timestamp lets us expire the cache after 2 minutes so it never goes stale.
// ─────────────────────────────────────────────────────────────────────────────
const feedCache = {
  data: null,         // the cached posts array
  page: 1,            // which page we were on
  hasMore: true,      // were there more posts to load?
  timestamp: null,    // when was it last fetched?
}
const CACHE_TTL = 2 * 60 * 1000 // 2 minutes in milliseconds

const isCacheValid = () =>
  feedCache.data &&
  feedCache.timestamp &&
  Date.now() - feedCache.timestamp < CACHE_TTL


// ─────────────────────────────────────────────────────────────────────────────
//  SKELETON LOADER
//  Renders N placeholder cards that match the shape of a real PostCard.
//  Uses a shimmer animation defined in home.css.
//  This makes the app FEEL faster — users see structure immediately
//  instead of a blank screen or a spinner.
// ─────────────────────────────────────────────────────────────────────────────
function PostSkeleton() {
  return (
    <div className="skeleton-card">
      <div className="skeleton-media shimmer" />
      <div className="skeleton-header">
        <div className="skeleton-avatar shimmer" />
        <div className="skeleton-lines">
          <div className="skeleton-line shimmer" style={{ width: "45%", height: "18px" }} />
        </div>
      </div>
      <div className="skeleton-line shimmer" style={{ width: "90%", marginBottom: "8px" }} />
      <div className="skeleton-line shimmer" style={{ width: "60%" }} />
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
//  HOW MANY COLUMNS OF POSTS FIT
//  One on phones, up to four on a large PC screen. Follows the feed's own width.
// ─────────────────────────────────────────────────────────────────────────────
const MIN_COLUMN = 300
const COLUMN_GAP = 28

function useColumnCount() {
  const ref = useRef(null)
  const [count, setCount] = useState(1)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const fits = Math.floor((entry.contentRect.width + COLUMN_GAP) / (MIN_COLUMN + COLUMN_GAP))
      const isWide = window.matchMedia("(min-width: 1025px), (orientation: landscape)").matches
      setCount(isWide ? Math.min(4, Math.max(1, fits)) : 1)
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return [ref, count]
}

// Puts each post in whichever column is shortest so far. Earlier posts never move
// when more load, so the page doesn't jump while someone is reading.
function splitIntoColumns(posts, count) {
  const columns = Array.from({ length: count }, () => ({ height: 0, items: [] }))
  posts.forEach((post, index) => {
    const shortest = columns.reduce((a, b) => (b.height < a.height ? b : a))
    shortest.items.push({ post, index })
    shortest.height += post.media_url ? 3 : 1 // a photo post is about three times as tall
  })
  return columns.map(column => column.items)
}


// ─────────────────────────────────────────────────────────────────────────────
//  PRODUCT TILE
// ─────────────────────────────────────────────────────────────────────────────
function ProductTile({ product }) {
  const navigate = useNavigate()
  return (
    <button type="button" className="pickTile" onClick={() => navigate(`/product/${product.id}`)}>
      {product.image_url
        ? <img src={product.image_url} alt="" loading="lazy" className="pickImage" />
        : <span className="pickImage" />
      }
      <span className="pickName">{product.name}</span>
      <span className="pickPrice">₦{Number(product.price).toLocaleString()}</span>
    </button>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
//  SUGGESTED SHOP OR PERSON
// ─────────────────────────────────────────────────────────────────────────────
function SuggestRow({ name, avatar_url, isVerified, meta, isFollowing, onOpen, onFollow }) {
  return (
    <div className="suggestRow">
      <button type="button" className="suggestLink" onClick={onOpen}>
        <UserAvatar avatar_url={avatar_url} name={name} size={40} />
        <span className="suggestText">
          <span className="suggestName">
            <span>{name}</span>
            {isVerified && <VerifiedIcon sx={{ fontSize: 15, color: "var(--accent)" }} />}
          </span>
          <span className="suggestMeta" style={{ display: "block" }}>{meta}</span>
        </span>
      </button>
      <button type="button" className={isFollowing ? "followingBtn" : "followBtn"} onClick={onFollow}>
        {isFollowing ? "Following" : "Follow"}
      </button>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
//  HOME
// ─────────────────────────────────────────────────────────────────────────────
function Home() {
  const [posts,          setPosts]          = useState([])
  const [feedLoading,    setFeedLoading]    = useState(true)   // first load
  const [loadingMore,    setLoadingMore]    = useState(false)  // subsequent pages
  const [failedPage,     setFailedPage]     = useState(0)      // page that did not load, 0 if none
  const [page,           setPage]           = useState(1)
  const [hasMore,        setHasMore]        = useState(true)   // are there more pages?
  const [showCompose,    setShowCompose]    = useState(false)
  const [trending,       setTrending]       = useState({ trending_posts: [], trending_words: [] })
  const [trendingLoading,setTrendingLoading]= useState(true)
  const [recommended,    setRecommended]    = useState([])
  const [topVendors,     setTopVendors]     = useState([])
  const [topAccounts,    setTopAccounts]    = useState([])
  const [sidebarLoading, setSidebarLoading] = useState(true)

  // ref to the invisible sentinel div at the bottom of the feed
  // IntersectionObserver watches this — when it becomes visible,
  // we know the user has scrolled to the bottom and we fetch the next page
  const bottomRef = useRef(null)
  const [feedRef, columnCount] = useColumnCount()

  const { activeIdentity }                  = useMode()
  const { user: me, loading: authLoading } = useAuth()
  const navigate                            = useNavigate()

  const POSTS_PER_PAGE = 3 // how many posts to load at a time


  // ── FETCH FEED ────────────────────────────────────────────────────────────
  // HOW PAGINATION WORKS:
  //   - First load: fetches page 1 (posts 1–10)
  //   - As user scrolls, IntersectionObserver fires → fetchMore() → page 2 (posts 11–20) etc.
  //   - Each response tells us if there are more posts via `hasMore` flag from backend
  //   - We APPEND new posts to the existing array instead of replacing it
  //
  // HOW CACHING WORKS:
  //   - Before fetching, we check feedCache — if it's less than 2 mins old, use it
  //   - After fetching, we save results into feedCache
  //   - When user navigates away and comes back, cache hit = no network request
  //   - Cache expires after 2 minutes so it never shows stale data for too long
  const fetchFeed = useCallback(async (pageNum = 1, append = false) => {
    // ── cache check (first page only) ────────────────────────────────
    if (pageNum === 1 && isCacheValid()) {
      setPosts(feedCache.data)
      setPage(feedCache.page)
      setHasMore(feedCache.hasMore)
      setFeedLoading(false)
      return
    }

    // ── set the right loading state ───────────────────────────────────
    // first load → show skeletons (feedLoading)
    // subsequent pages → show "Loading more..." at bottom (loadingMore)
    if (pageNum === 1) setFeedLoading(true)
    else setLoadingMore(true)

    try {


      const res = await axios.get(`${API_URL}/posts/feed`, {
        params: {
          page:  pageNum,
          limit: POSTS_PER_PAGE,
        },
      })

      const newPosts = res.data.posts || []
      const more     = res.data.hasMore ?? newPosts.length === POSTS_PER_PAGE

      // ── append or replace ─────────────────────────────────────────
      // page 1 → replace entire feed
      // page 2+ → append to existing posts
      setPosts(prev => append ? [...prev, ...newPosts] : newPosts)
      setFailedPage(0)
      setHasMore(more)
      setPage(pageNum)

      // ── save to cache (page 1 only — we cache the initial load) ──
      if (pageNum === 1) {
        feedCache.data      = newPosts
        feedCache.page      = pageNum
        feedCache.hasMore   = more
        feedCache.timestamp = Date.now()
      }

    } catch (err) {
      setFailedPage(pageNum)
    } finally {
      setFeedLoading(false)
      setLoadingMore(false)
    }
  }, [authLoading])


  // ── INITIAL FEED LOAD ─────────────────────────────────────────────────────
  useEffect(() => {
    if (authLoading) return
    fetchFeed(1, false)
  }, [authLoading])


  // ── INFINITE SCROLL ───────────────────────────────────────────────────────
  // HOW IT WORKS:
  //   - There's an invisible <div ref={bottomRef}> at the very bottom of the feed
  //   - IntersectionObserver watches it
  //   - When it enters the viewport (user scrolled to bottom), we call fetchMore()
  //   - fetchMore increments the page and fetches the next batch
  //   - We stop when hasMore is false (backend says no more posts)
  useEffect(() => {
  if (!bottomRef.current) return
  // a failed page waits for "Try again", or an unreachable server would be asked forever
  if (!hasMore || feedLoading || failedPage) return

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting && !loadingMore) {
        setPage(prev => prev + 1) // ← only update page, don't call fetchFeed directly
      }
    },
    { threshold: 0.1 }
  )

  observer.observe(bottomRef.current)
  return () => observer.disconnect()
}, [hasMore, feedLoading, loadingMore, failedPage]) // ← stable deps, no fetchFeed here

useEffect(() => {
  if (page === 1) return // ← initial load handled separately
  fetchFeed(page, true)
}, [page]) // ← only fires when page actually changes

  // ── RECOMMENDED PRODUCTS ──────────────────────────────────────────────────
  useEffect(() => {
    if (authLoading || !me) return
    const fetchRecommended = async () => {
      try {
        const res = await axios.get(`${API_URL}/products/recommended`
        )
        if (res.data.products.length === 0) {
          const fallback = await axios.get(`${API_URL}/products`)
          const allProducts = Object.values(fallback.data.products).flat().slice(0, 6)
          setRecommended(allProducts)
        } else {
          setRecommended(res.data.products)
        }
      } catch (err) {
        console.error(err)
      }
    }
    fetchRecommended()
  }, [authLoading, me])


  // ── TRENDING ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (authLoading) return
    const fetchTrending = async () => {
      try {
        const res = await axios.get(`${API_URL}/posts/trending`
        )
        setTrending(res.data)
      } catch (err) {
        console.error(err)
      } finally {
        setTrendingLoading(false)
      }
    }
    fetchTrending()
  }, [authLoading])

useEffect(() => {
  const handleHomeRefresh = () => {
    feedCache.timestamp = null // invalidate cache so fetchFeed doesn't short-circuit
    fetchFeed(1, false)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  window.addEventListener("home-refresh", handleHomeRefresh)
  return () => window.removeEventListener("home-refresh", handleHomeRefresh)
}, [fetchFeed])
  // ── SIDEBAR ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (authLoading) return
    const fetchSidebar = async () => {
      try {
        const [vendorsRes, accountsRes] = await Promise.all([
          axios.get(`${API_URL}/users/top-vendors`),
          axios.get(`${API_URL}/users/top-accounts`)
        ])
        setTopVendors(vendorsRes.data.vendors)
        setTopAccounts(accountsRes.data.accounts)
      } catch (err) {
        console.error(err)
      } finally {
        setSidebarLoading(false)
      }
    }
    fetchSidebar()
  }, [authLoading])


  // ── NEW POST (prepend to feed + update cache) ─────────────────────────────
  const handleNewPost = (post) => {
    const enriched = {
      ...post,
      username:         activeIdentity.username,
      name:             activeIdentity.name,
      avatar_url:       activeIdentity.avatar_url,
      author_type:      activeIdentity.type,
      real_username:    me?.username,
      liked_by_me:      false,
      reposted_by_me:   false,
      bookmarked_by_me: false,
      likes_count:      0,
      comments_count:   0,
      reposts_count:    0,
      bookmarks_count:  0,
    }
    setPosts(prev => {
      const updated = [enriched, ...prev]
      // keep cache in sync so navigating away and back still shows the new post
      if (feedCache.data) feedCache.data = updated
      return updated
    })
  }


  // ── LIKE TOGGLE ───────────────────────────────────────────────────────────
  const handleLikeToggle = async (post) => {
  const liked = post.liked_by_me

  // optimistic update first — UI responds instantly
  setPosts(prev => prev.map(p =>
    p.id === post.id
      ? { ...p, liked_by_me: !liked, likes_count: liked ? Number(p.likes_count) - 1 : Number(p.likes_count) + 1 }
      : p
  ))

  try {
    if (liked) {
      await axios.delete(`${API_URL}/posts/${post.id}/like`)
    } else {
      await axios.post(`${API_URL}/posts/${post.id}/like`)
    }
  } catch (err) {
    // rollback on failure
    setPosts(prev => prev.map(p =>
      p.id === post.id
        ? { ...p, liked_by_me: liked, likes_count: liked ? Number(p.likes_count) + 1 : Number(p.likes_count) - 1 }
        : p
    ))
    console.error("Like error:", err)
  }
}


  // ── REPOST TOGGLE ─────────────────────────────────────────────────────────
  const handleRepostToggle = async (post) => {
    const reposted = post.reposted_by_me

    setPosts(prev => prev.map(p =>
        p.id === post.id
          ? { ...p, reposted_by_me: !reposted, reposts_count: reposted ? Number(p.reposts_count) - 1 : Number(p.reposts_count) + 1 }
          : p
      ))
    try {
      if (reposted) {
        await axios.delete(`${API_URL}/posts/${post.id}/repost`)
      } else {
        await axios.post(`${API_URL}/posts/${post.id}/repost`)
      }
      
    } catch (err) {
      setPosts(prev => prev.map(p =>
        p.id === post.id
          ? { ...p, reposted_by_me: reposted, reposts_count: reposted ? Number(p.reposts_count) + 1 : Number(p.reposts_count) - 1 }
          : p
      ))
      console.error("Repost error:", err)
    }
  }


  // ── BOOKMARK TOGGLE ───────────────────────────────────────────────────────
  const handleBookmarkToggle = async (post) => {
    const bookmarked = post.bookmarked_by_me
    setPosts(prev => prev.map(p =>
        p.id === post.id
          ? { ...p, bookmarked_by_me: !bookmarked, bookmarks_count: bookmarked ? Number(p.bookmarks_count) - 1 : Number(p.bookmarks_count) + 1 }
          : p
      ))
    try {
      if (bookmarked) {
        await axios.delete(`${API_URL}/posts/${post.id}/bookmark`)
      } else {
        await axios.post(`${API_URL}/posts/${post.id}/bookmark`)
      }
      
    } catch (err) {
      setPosts(prev => prev.map(p =>
        p.id === post.id
          ? { ...p, bookmarked_by_me: bookmarked, bookmarks_count: bookmarked ? Number(p.bookmarks_count) + 1 : Number(p.bookmarks_count) - 1 }
          : p
      ))
      console.error("Bookmark error:", err)
    }
  }


  // ── VENDOR FOLLOW ─────────────────────────────────────────────────────────
  const handleVendorFollow = async (targetId) => {
    const vendor = topVendors.find(v => v.id === targetId)
    if (!vendor) return
    try {
      
      if (vendor.is_following) {
        await axios.delete(`${API_URL}/vendors/${vendor.vendor_profile_id}/follow`)
      } else {
        await axios.post(`${API_URL}/vendors/${vendor.vendor_profile_id}/follow`, {})
      }
      setTopVendors(prev => prev.map(v =>
        v.id === targetId ? { ...v, is_following: !v.is_following } : v
      ))
    } catch (err) { console.error(err) }
  }


  // ── ACCOUNT FOLLOW ────────────────────────────────────────────────────────
  const handleAccountFollow = async (targetId) => {
    const account = topAccounts.find(a => a.id === targetId)
    if (!account) return
    try {
      if (account.is_following) {
        await axios.delete(`${API_URL}/profile/${account.username}/follow`)
      } else {
        await axios.post(`${API_URL}/profile/${account.username}/follow`)
      }
      setTopAccounts(prev => prev.map(a =>
        a.id === targetId ? { ...a, is_following: !a.is_following } : a
      ))
    } catch (err) { console.error(err) }
  }
  
const preloadMedia = (posts, currentIndex) => {
  const nextPosts = posts.slice(currentIndex + 1, currentIndex + 4)
  nextPosts.forEach(post => {
    if (!post.media_url) return
    if (post.media_type === "image") {
      const img = new Image()
      img.src = post.media_url
    } else if (post.media_type === "video") {
      // fetch with low priority instead of link preload
      } else if (post.media_type === "video") {
  fetch(post.media_url, { method: "GET" }).catch(() => {})

    }
  })
}
  const shownPosts = posts.filter(post => post && post.id)
  useEffect(() => { preloadMedia(posts, 0) }, [posts])

  const openShop = (vendor) => {
    const slug = vendor.business_name?.toLowerCase().replace(/ /g, "-")
    if (slug) navigate(`/shop/${slug}`)
  }

  // ── RENDER ────────────────────────────────────────────────────────────────
  return (
    <div className="homePage">
      {!authLoading && (
        <HomeHero
          name={me ? activeIdentity.name || me.username : null}
          isGuest={!me}
          onCompose={() => setShowCompose(true)}
        />
      )}

      <div className="homeMain">

        {/* ── Feed ── */}
        <main className="feedsSection" ref={feedRef}>

          {/* phones have no side columns, so shops get a row of their own */}
          {topVendors.length > 0 && (
            <div className="shopRow">
              {topVendors.map((v) => (
                <button type="button" key={v.id} className="shopRowItem" onClick={() => openShop(v)}>
                  <span className="shopRowPhoto">
                    <UserAvatar avatar_url={v.avatar_url} name={v.business_name || v.name} size={62} />
                  </span>
                  <span className="shopRowName">{v.business_name || v.name}</span>
                </button>
              ))}
            </div>
          )}

          {/* ── SKELETON: shown on first load only ── */}
          {feedLoading && (
            <div className="feedColumns" style={{ "--columns": columnCount }}>
              <PostSkeleton />
              <PostSkeleton />
              <PostSkeleton />
            </div>
          )}

          {!feedLoading && !failedPage && posts.length === 0 && (
            <p className="feedNote">No posts yet. Be the first to share something.</p>
          )}

          {!feedLoading && (
            <div className="feedColumns" style={{ "--columns": columnCount }}>
              {splitIntoColumns(shownPosts, columnCount).map((items, column) => (
                <div key={column} className="feedColumn">
                  {items.map(({ post, index }) => (
                    <React.Fragment key={post.id}>
                      <PostCard
                        post={post}
                        onLikeToggle={handleLikeToggle}
                        onRepostToggle={handleRepostToggle}
                        onBookmarkToggle={handleBookmarkToggle}
                        onDelete={(postId) => setPosts(prev => prev.filter(p => p.id !== postId))}
                      />
                      {index === 2 && <FanFavoriteBanner />}
                      {/* wide windows already show these on the right */}
                      {columnCount === 1 && index > 0 && (index + 1) % 5 === 0 && recommended.length > 0 && (
                        <section className="feedCard pickCard">
                          <h2 className="sideTitle">Picked for you</h2>
                          <div className="pickStrip">
                            {recommended.map(p => <ProductTile key={p.id} product={p} />)}
                          </div>
                        </section>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* ── INFINITE SCROLL SENTINEL ──────────────────────────────────
              This invisible div sits at the bottom of the feed.
              IntersectionObserver watches it — when it becomes visible
              (user scrolled to bottom), we fetch the next page.
          ── */}
          <div ref={bottomRef} style={{ height: "1px" }} />

          {/* ── loading more indicator (not skeletons — feed already visible) ── */}
          {loadingMore && (
            <div className="feedLoadingMore">
              <div className="dot-pulse" />
              <div className="dot-pulse" style={{ animationDelay: "0.15s" }} />
              <div className="dot-pulse" style={{ animationDelay: "0.3s" }} />
            </div>
          )}

          {failedPage > 0 && !feedLoading && !loadingMore && (
            <div className="feedNote">
              <p>Posts didn't load. Check your connection.</p>
              <button type="button" className="feedRetry" onClick={() => fetchFeed(failedPage, failedPage > 1)}>
                Try again
              </button>
            </div>
          )}

          {/* ── end of feed message ── */}
          {!hasMore && !feedLoading && posts.length > 0 && (
            <p className="feedNote">You're all caught up.</p>
          )}
        </main>


        {/* ── Right: who to follow, trending and products ── */}
        <aside className="homeSide">
          <section>
            <h2 className="sideTitle">Top shops</h2>
            <div className="suggestList">
              {topVendors.length === 0 && !sidebarLoading && <p className="sideNote">No shops yet.</p>}
              {topVendors.map((v) => (
                <SuggestRow
                  key={v.id}
                  name={v.business_name || v.name}
                  avatar_url={v.avatar_url}
                  isVerified={v.is_verified}
                  isFollowing={v.is_following}
                  meta={<>
                    <StarIcon /> {v.avg_rating > 0 ? Number(v.avg_rating).toFixed(1) : "New"} · {v.completed_orders || 0} orders
                  </>}
                  onOpen={() => openShop(v)}
                  onFollow={() => handleVendorFollow(v.id)}
                />
              ))}
            </div>
          </section>

          <section>
            <h2 className="sideTitle">Top people</h2>
            <div className="suggestList">
              {topAccounts.length === 0 && !sidebarLoading && <p className="sideNote">No accounts yet.</p>}
              {topAccounts.map((a) => (
                <SuggestRow
                  key={a.id}
                  name={a.name || a.username}
                  avatar_url={a.avatar_url}
                  isVerified={a.is_verified}
                  isFollowing={a.is_following}
                  meta={`${a.followers_count} followers`}
                  onOpen={() => navigate(`/profile/${a.username}`)}
                  onFollow={() => handleAccountFollow(a.id)}
                />
              ))}
            </div>
          </section>

          <section>
            <h2 className="sideTitle">What's happening</h2>
            {trendingLoading && <p className="sideNote">Loading...</p>}
            {trending.trending_words.length > 0 && (
              <div className="trendWords">
                {trending.trending_words.map((w) => <span key={w.word}>#{w.word}</span>)}
              </div>
            )}
            {trending.trending_posts.map((post) => (
              <button type="button" key={post.id} className="trendPost" onClick={() => navigate(`/post/${post.id}`)}>
                <span className="trendAuthor">
                  <UserAvatar avatar_url={post.display_avatar} name={post.display_name} size={22} />
                  {post.display_name}
                </span>
                <span className="trendText">{post.post_text}</span>
              </button>
            ))}
            {!trendingLoading && trending.trending_posts.length === 0 && (
              <p className="sideNote">No trending posts yet today.</p>
            )}
          </section>

          {recommended.length > 0 && (
            <section>
              <h2 className="sideTitle">Picked for you</h2>
              <div className="pickGrid">
                {recommended.slice(0, 4).map(p => <ProductTile key={p.id} product={p} />)}
              </div>
            </section>
          )}
        </aside>

      </div>

      {/* FAB */}
      <button className="fab-create" onClick={() => setShowCompose(true)} aria-label="Create post" title="Create post">
        <AddRoundedIcon sx={{ fontSize: 28 }} />
      </button>

      {showCompose && (
        <CreatePostModal
          onClose={() => setShowCompose(false)}
          onPostCreated={handleNewPost}
        />
      )}
    </div>
  )
}

export default Home
