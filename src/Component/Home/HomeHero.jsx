import { Link } from "react-router-dom";
import {
  PlusIcon as AddRoundedIcon,
} from "../Common/icons";
import OrbField from "../Effects/OrbField";

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

// The greeting at the top of Home, in front of the orbs
export default function HomeHero({ name, isGuest, onCompose }) {
  const firstName = name?.trim().split(/\s+/)[0];

  return (
    <header className="homeHero">
      <OrbField layout="hero" />
      <div className="homeHeroWords">
        <h1 className="homeHeroGreeting display">
          {getGreeting()}{firstName && <>, <span>{firstName}</span></>}
        </h1>
        <p className="homeHeroLine">See what campus is talking about and selling today.</p>
        <div className="homeHeroButtons">
          {isGuest ? (
            <Link to="/usersignIn" className="heroButton isMain">Sign in</Link>
          ) : (
            <button type="button" className="heroButton isMain" onClick={onCompose}>
              <AddRoundedIcon sx={{ fontSize: 20 }} /> New post
            </button>
          )}
          <Link to="/cart" className="heroButton">Market</Link>
        </div>
      </div>
    </header>
  );
}
