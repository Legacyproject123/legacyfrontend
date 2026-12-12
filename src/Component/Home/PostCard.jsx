import { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import {
  HeartIcon as FavoriteBorderRoundedIcon,
  HeartSolidIcon as FavoriteRoundedIcon,
  MessageCircleIcon as ChatBubbleOutlineRoundedIcon,
  Repeat2Icon as RepeatRoundedIcon,
  BookmarkIcon as BookmarkBorderRoundedIcon,
  BookmarkSolidIcon as BookmarkRoundedIcon,
  EllipsisIcon as MoreHorizRoundedIcon,
  StoreIcon as StorefrontOutlinedIcon,
  CopyIcon as ContentCopyRoundedIcon,
  Trash2Icon as DeleteOutlineRoundedIcon,
  UserRoundIcon as PersonOutlineRoundedIcon,
  VolumeXIcon as VolumeOffIcon,
  Volume2Icon as VolumeUpIcon,
  XIcon as CloseIcon,
} from "../Common/icons";
import { setFocusActions, openFocus, copyText } from "../Effects/focusActions";
import WinnerBadge from "../Leaderboard/WinnerBadge";
import CommentModal from "./Comment/commentModel";
import { useNavigate } from "react-router-dom";
import UserAvatar from "../Common/UserAvatar";
import { useAuth } from "../Context/AuthContext";
import { API_URL } from "../Authentication/Authentication";

// ── Global single-video manager (Bug #1) ─────────────────────────────────────
const videoManager = {
  current: null,
  play(videoEl) {
    if (this.current && this.current !== videoEl) {
      this.current.pause();
    }
    this.current = videoEl;
  },
  clear(videoEl) {
    if (this.current === videoEl) this.current = null;
  },
};

// ── ImageLightbox ─────────────────────────────────────────────────────────────
function ImageLightbox({ src, onClose }) {
  // close on Escape key
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--veil)",
        backdropFilter: "blur(26px) saturate(1.4)",
        WebkitBackdropFilter: "blur(26px) saturate(1.4)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        cursor: "zoom-out",
      }}
    >
      {/* close button */}
      <button
        onClick={onClose}
        aria-label="Close photo"
        style={{
          position: "absolute",
          top: 16,
          right: 16,
          background: "rgba(44,26,51,0.45)",
          border: "none",
          borderRadius: "50%",
          width: 40,
          height: 40,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          color: "#fff",
          backdropFilter: "blur(4px)",
        }}
      >
        <CloseIcon sx={{ fontSize: 22 }} />
      </button>

      {/* image — stopPropagation so clicking the image itself doesn't close */}
      <img
        src={src}
        alt="full size"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "100%",
          maxHeight: "90vh",
          objectFit: "contain",
          borderRadius: "22px",
          animation: "popupIn 460ms cubic-bezier(0.25, 1.25, 0.45, 1) backwards",
          cursor: "default",
          boxShadow: "0 8px 40px rgba(0,0,0,0.6)",
        }}
      />
    </div>
  );
}

// ── VideoThumb ────────────────────────────────────────────────────────────────
function VideoThumb({ src, postId }) {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          videoManager.play(vid);
          vid.play().catch(() => {});
        } else {
          vid.pause();
          videoManager.clear(vid);
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(vid);
    return () => { observer.disconnect(); videoManager.clear(vid); };
  }, []);

  const handleMuteToggle = (e) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setMuted(vid.muted);
  };
  const thumbnail = src?.replace(/\.(mp4|mov|webm)$/i, ".jpg")

  return (
    <div
      className="ImgOrVideo isVideo"
      style={{ position: "relative", cursor: "pointer" }}
      onClick={() => navigate(`/reels/${postId}`)}
    >
     <video
  ref={videoRef}
  src={src}
  loop
  playsInline
  muted={muted}
  poster={thumbnail}
  preload="none"
  style={{ pointerEvents: "none" }}
/>
      <button
        onClick={handleMuteToggle}
        aria-label={muted ? "Turn sound on" : "Turn sound off"}
        style={{
          position: "absolute",
          bottom: 8, right: 8,
          background: "rgba(0,0,0,0.55)",
          border: "none", borderRadius: "50%",
          width: 34, height: 34,
          display: "flex", alignItems: "center", justifyContent: "center",
          cursor: "pointer", color: "#fff",
          backdropFilter: "blur(4px)", zIndex: 2,
        }}
      >
        {muted ? <VolumeOffIcon sx={{ fontSize: 17 }} /> : <VolumeUpIcon sx={{ fontSize: 17 }} />}
      </button>
    </div>
  );
}

// ── PostCard ──────────────────────────────────────────────────────────────────
export default function PostCard(props) {
  if (!props.post?.id) return null;
  return <Card {...props} />;
}

function Card({
  post,
  onLikeToggle,
  onRepostToggle,
  onBookmarkToggle,
  onDelete,
  autoOpenComments = false,
}) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isLiked      = post.liked_by_me;
  const isReposted   = post.reposted_by_me;
  const isBookmarked = post.bookmarked_by_me;

  const [showCommentModal,   setShowCommentModal]   = useState(false);
  const [lightboxSrc,        setLightboxSrc]        = useState(null);
  const [viewCounted,        setViewCounted]        = useState(false);
  const [badges,             setBadges]             = useState([]);
  const [localCommentsCount, setLocalCommentsCount] = useState(post.comments_count || 0);

  const cardRef = useRef(null);

  useEffect(() => {
    if (autoOpenComments) setShowCommentModal(true);
  }, [autoOpenComments]);

  useEffect(() => {
    const fetchBadges = async () => {
      try {
        const res = await axios.get(`${API_URL}/leaderboard/badges/${post.user_id}`);
        setBadges(res.data.badges);
      } catch {}
    };
    if (post.user_id) fetchBadges();
  }, [post.user_id]);

  useEffect(() => {
    setLocalCommentsCount(post.comments_count || 0);
  }, [post.comments_count]);
  
  const recordView = useCallback(async () => {
    if (viewCounted || !user) return;
    try {
      await axios.post(
        `${API_URL}/posts/${post.id}/view`,
        {},
      );
      setViewCounted(true);
    } catch (err) {
      console.error("View record failed silently:", err);
    }
  }, [post.id, user, viewCounted]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !viewCounted) recordView();
        });
      },
      { threshold: 0.6 }
    );
    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [recordView, viewCounted]);

   const handleDelete = async ()=> {
       if (!window.confirm("Delete this post?")) return;
                  try {
                    await axios.delete(`${API_URL}/posts/${post.id}`);
                    onDelete?.(post.id);
                  } 
                  catch (err) {
                    console.error(err); }
   }
  const goToProfile = () => {
  if (post.author_type === "business") {
    const slug = post.business_name?.toLowerCase().replace(/ /g, "-");
    if (slug) navigate(`/shop/${slug}`);
  } else {
    navigate(`/profile/${post.username}`);
  }
};


const displayAvatar = post.author_type === "business"
  ? (post.vendor_avatar_url || post.display_avatar || null)
  : post.avatar_url

const displayName = post.author_type === "business"
  ? post.business_name
  : (post.name || post.username)

  // what shows under the post when it is held or its "more" button is pressed
  useEffect(() => {
    const card = cardRef.current;
    // go through the post's own button, so a like from here behaves like any other
    const press = (label) => card.querySelector(`.postAction[aria-label="${label}"]`)?.click();

    setFocusActions(card, () => [
      { label: isLiked ? "Unlike" : "Like", Icon: isLiked ? FavoriteRoundedIcon : FavoriteBorderRoundedIcon, run: () => press("Like") },
      { label: "Comment", Icon: ChatBubbleOutlineRoundedIcon, run: () => press("Comments") },
      { label: isBookmarked ? "Remove from saved" : "Save post", Icon: isBookmarked ? BookmarkRoundedIcon : BookmarkBorderRoundedIcon, run: () => press("Save post") },
      post.post_text && { label: "Copy text", Icon: ContentCopyRoundedIcon, run: () => copyText(post.post_text) },
      { label: post.author_type === "business" ? "Visit shop" : "View profile", Icon: PersonOutlineRoundedIcon, run: goToProfile },
      user && user.id === post.user_id && { label: "Delete post", Icon: DeleteOutlineRoundedIcon, danger: true, run: handleDelete },
    ].filter(Boolean));
  });

  return (
    <article className={`userPostFeed ${post.media_url ? "" : "isNote"}`} ref={cardRef}>
      {/* image — click opens lightbox */}
      {post.media_url && post.media_type === "image" && (
        <div
          className="ImgOrVideo"
          style={{ cursor: "zoom-in" }}
          onClick={() => setLightboxSrc(post.media_url)}
        >
          <img
            src={post.media_url}
            alt={`Posted by ${displayName}`}
            loading="lazy"
            onError={(e) => { e.target.parentElement.style.display = "none"; }}
          />
        </div>
      )}

      {/* video — autoplay, mute toggle, click → reels */}
      {post.media_url && post.media_type === "video" && (
        <VideoThumb src={post.media_url} postId={post.id} />
      )}

      <header className="postHeader">
        <button type="button" className="postAuthor" onClick={goToProfile}>
          <UserAvatar avatar_url={displayAvatar} name={displayName} size={40} />
          <span style={{ minWidth: 0 }}>
            <span className="postAuthorName" style={{ display: "block" }}>{displayName}</span>
            {post.author_type === "business" && (
              <span className="postAuthorKind">
                <StorefrontOutlinedIcon /> Shop
              </span>
            )}
          </span>
        </button>
        <WinnerBadge badges={badges} size="small" />

        <button
          type="button"
          className="postMenuBtn"
          aria-label="Post options"
          aria-haspopup="menu"
          onClick={() => openFocus(cardRef.current)}
        >
          <MoreHorizRoundedIcon sx={{ fontSize: 22 }} />
        </button>
      </header>

      {post.post_text && <p className="postText">{post.post_text}</p>}

      <div className="postActions">
        <button
          type="button"
          className={`postAction ${isLiked ? "isLiked" : ""}`}
          aria-label="Like"
          aria-pressed={!!isLiked}
          onClick={() => onLikeToggle(post)}
        >
          {isLiked ? <FavoriteRoundedIcon /> : <FavoriteBorderRoundedIcon />}
          {post.likes_count || 0}
        </button>

        <button
          type="button"
          className="postAction"
          aria-label="Comments"
          onClick={() => setShowCommentModal(true)}
        >
          <ChatBubbleOutlineRoundedIcon sx={{ transform: "scale(0.92)" }} />
          {localCommentsCount}
        </button>

        <button
          type="button"
          className={`postAction ${isReposted ? "isReposted" : ""}`}
          aria-label="Repost"
          aria-pressed={!!isReposted}
          onClick={() => onRepostToggle(post)}
        >
          <RepeatRoundedIcon />
          {post.reposts_count || 0}
        </button>

        <button
          type="button"
          className={`postAction ${isBookmarked ? "isSaved" : ""}`}
          aria-label="Save post"
          aria-pressed={!!isBookmarked}
          onClick={() => onBookmarkToggle(post)}
        >
          {isBookmarked ? <BookmarkRoundedIcon /> : <BookmarkBorderRoundedIcon />}
          {post.bookmarks_count || 0}
        </button>

        <span className="postViews">{Number(post.views_count || 0).toLocaleString()} views</span>
      </div>

      {/* fullscreen image lightbox */}
      {lightboxSrc && (
        <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
      )}

      {showCommentModal && (
        <CommentModal
          post={post}
          onClose={() => setShowCommentModal(false)}
          onCommentAdded={() => setLocalCommentsCount(prev => prev + 1)}
        />
      )}
    </article>
  );
}
