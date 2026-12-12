import { useState, useEffect } from "react"
import axios from "axios"
import { API_URL } from "../../Authentication/Authentication"
import PostCard from "../PostCard"
import "../home.css"

export default function Bookmarks() {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await axios.get(`${API_URL}/posts/bookmarks`)
        setPosts(res.data.posts)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [])

  const handleBookmarkToggle = async (post) => {
    await axios.delete(`${API_URL}/posts/${post.id}/bookmark`)
    setPosts((prev) => prev.filter((p) => p.id !== post.id)) // remove from page instantly
  }

  // likes and reposts work the same way: an on/off flag and a count
  const toggle = async (post, action, flag, count) => {
    const on = post[flag]
    try {
      if (on) await axios.delete(`${API_URL}/posts/${post.id}/${action}`)
      else await axios.post(`${API_URL}/posts/${post.id}/${action}`)
      setPosts((prev) => prev.map((p) =>
        p.id === post.id ? { ...p, [flag]: !on, [count]: Number(p[count]) + (on ? -1 : 1) } : p
      ))
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <main className="bookmarksPage">
      <h1>Saved posts</h1>
      {loading && <p className="feedNote">Loading...</p>}
      {!loading && posts.length === 0 && <p className="feedNote">Nothing saved yet. Tap the bookmark on a post to keep it here.</p>}
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onLikeToggle={(p) => toggle(p, "like", "liked_by_me", "likes_count")}
          onRepostToggle={(p) => toggle(p, "repost", "reposted_by_me", "reposts_count")}
          onBookmarkToggle={handleBookmarkToggle}
        />
      ))}
    </main>
  )
}