import { useState, useEffect } from "react";
import axios from "axios";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import {
  HouseIcon as HomeOutlinedIcon,
  HouseTintedIcon as HomeRoundedIcon,
  SearchIcon as SearchRoundedIcon,
  StoreIcon as StorefrontOutlinedIcon,
  StoreTintedIcon as StorefrontRoundedIcon,
  MessageCircleIcon as ChatBubbleOutlineRoundedIcon,
  MessageCircleTintedIcon as ChatBubbleRoundedIcon,
  BellIcon as NotificationsNoneRoundedIcon,
  BellTintedIcon as NotificationsRoundedIcon,
  TrophyIcon as EmojiEventsOutlinedIcon,
  TrophyIcon as EmojiEventsRoundedIcon,
  SettingsIcon as SettingsOutlinedIcon,
  SettingsIcon as SettingsRoundedIcon,
} from "../Common/icons";
import { API_URL } from "../Authentication/Authentication";
import UserAvatar from "../Common/UserAvatar";
import { useAuth } from "../Context/AuthContext";
import { useMode } from "../Context/modeContext";
import ThemeToggle from "./ThemeToggle";
import "./nav.css";

// ── unread count — polls every 30s while signed in ───────────────────────────
function useUnreadCount(path, user) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetchCount = async () => {
      try {
        const res = await axios.get(`${API_URL}${path}`);
        setCount(res.data.count);
      } catch (err) {
        console.error(err);
      }
    };
    fetchCount();
    const interval = setInterval(fetchCount, 30000);
    return () => clearInterval(interval);
  }, [path, user]);

  return user ? count : 0;
}

function NavItem({ to, label, Icon, ActiveIcon, count = 0, onClick, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className="navItem"
      aria-label={count > 0 ? `${label}, ${count} unread` : label}
      title={label}
    >
      {({ isActive }) => (
        <>
          <span className="navIcon">
            {isActive ? <ActiveIcon /> : <Icon />}
            {count > 0 && <span className="navBadge">{count > 9 ? "9+" : count}</span>}
          </span>
          <span className="navLabel">{label}</span>
        </>
      )}
    </NavLink>
  );
}

function NavBar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
  const { mode, activeIdentity } = useMode();

  const unreadNotifications = useUnreadCount("/notifications/unread-count", user);
  const unreadMessages = useUnreadCount("/messages/unread-count", user);

  const isBusiness = mode === "business";

  // tapping Home while already on Home scrolls up and refreshes the feed
  const handleHomeClick = (e) => {
    if (pathname !== "/") return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.dispatchEvent(new Event("home-refresh"));
  };

  const ranksItem = {
    to: "/leaderboard",
    label: "Ranks",
    Icon: EmojiEventsOutlinedIcon,
    ActiveIcon: EmojiEventsRoundedIcon,
  };
  const notificationsItem = {
    to: "/notifications",
    label: "Notifications",
    Icon: NotificationsNoneRoundedIcon,
    ActiveIcon: NotificationsRoundedIcon,
    count: unreadNotifications,
  };

  const wordmark = (
    <Link to="/" className="wordmark" aria-label="Cruizen, home" onClick={handleHomeClick}>
      <span className="logoC" />
      <span className="display">RUIZEN</span>
    </Link>
  );

  const pages = (
    <>
      <NavItem to="/" end label="Home" Icon={HomeOutlinedIcon} ActiveIcon={HomeRoundedIcon} onClick={handleHomeClick} />
      <NavItem to="/search" label="Search" Icon={SearchRoundedIcon} ActiveIcon={SearchRoundedIcon} />
      <NavItem to="/cart" label="Market" Icon={StorefrontOutlinedIcon} ActiveIcon={StorefrontRoundedIcon} />
      <NavItem to="/messages" label="Messages" Icon={ChatBubbleOutlineRoundedIcon} ActiveIcon={ChatBubbleRoundedIcon} count={unreadMessages} />
      {user && (
        <NavLink to={`/profile/${user.username}`} end className="navItem">
          <span className="navIcon navAvatar">
            <UserAvatar
              avatar_url={isBusiness ? activeIdentity.avatar_url : user.avatar_url}
              name={isBusiness ? activeIdentity.name : user.name || user.username}
              size={26}
            />
          </span>
          <span className="navLabel">{isBusiness ? "Business" : "Profile"}</span>
        </NavLink>
      )}
    </>
  );

  return (
    <>
      {!loading && !user && pathname !== "/" && (
        <div className="guestBanner">
          <span>You're browsing as a guest.</span>
          <button onClick={() => navigate("/usersignIn")}>Sign in</button>
        </div>
      )}

      {/* ── PC and landscape ── */}
      <aside className="sideBar">
        {wordmark}
        <nav className="sideBarPages" aria-label="Main">
          {pages}
          <NavItem {...notificationsItem} />
          <NavItem {...ranksItem} />
        </nav>
        <div className="sideBarFoot">
          <ThemeToggle />
          {user && <NavItem to="/settings" label="Settings" Icon={SettingsOutlinedIcon} ActiveIcon={SettingsRoundedIcon} />}
        </div>
      </aside>

      {/* ── phones: logo and shortcuts on top, pages within thumb's reach ── */}
      <header className="topBar">
        {wordmark}
        <div className="topBarActions">
          <ThemeToggle />
          <NavItem {...ranksItem} />
          <NavItem {...notificationsItem} />
        </div>
      </header>
      <nav className="tabBar" aria-label="Main">{pages}</nav>
    </>
  );
}

export default NavBar;
