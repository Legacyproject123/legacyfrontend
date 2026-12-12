import { useEffect, useState } from "react";
import axios from "axios";
import {
  XIcon as CloseIcon,
  SearchIcon,
} from "../Common/icons";
import { API_URL } from "../Authentication/Authentication";
import { useAuth } from "../Context/AuthContext";
import UserAvatar from "../Common/UserAvatar";
import "./NewMessage.css";

const RECENT_LIMIT = 8;

// Pick someone to message. Opens over the chat list, which stays as it was.
// `onPick(userId)` starts the chat and resolves to true once it is open.
export default function NewMessage({ conversations, onOpenConversation, onPick, onClose }) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState(null); // { query, people }, or null before the first search
  const [suggested, setSuggested] = useState([]);
  const [problem, setProblem] = useState("");
  const [startingId, setStartingId] = useState(null);

  const term = query.trim();
  const recent = conversations.slice(0, RECENT_LIMIT);
  const recentIds = new Set(recent.map((conv) => conv.other_user_id));
  const people = suggested.filter((person) => !recentIds.has(person.id));
  const searching = term !== "" && found?.query !== term && !problem;

  useEffect(() => {
    axios.get(`${API_URL}/users/top-accounts`)
      .then((res) => setSuggested(res.data.accounts || []))
      .catch(console.error); // only suggestions: search still works without them
  }, []);

  useEffect(() => {
    if (!term) return;
    let current = true; // a slow answer must not replace a newer one
    const timer = setTimeout(async () => {
      try {
        const res = await axios.get(`${API_URL}/search`, { params: { q: term, type: "users" } });
        if (current) setFound({ query: term, people: (res.data.users || []).filter((person) => person.id !== user?.id) });
      } catch (err) {
        console.error(err);
        if (current) setProblem("Search didn't work. Check your connection and try again.");
      }
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [term, user?.id]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pick = async (person) => {
    if (startingId) return;
    setStartingId(person.id);
    setProblem("");
    const opened = await onPick(person.id);
    if (!opened) {
      setStartingId(null);
      setProblem(`Couldn't open a chat with ${person.name || person.username}. Try again.`);
    }
  };

  const results = term && found?.query === term ? found.people : [];

  const personRow = (person) => (
    <button key={person.id} type="button" className="personRow" onClick={() => pick(person)} disabled={startingId !== null}>
      <UserAvatar avatar_url={person.avatar_url} name={person.name || person.username} size={48} />
      <span className="personWords">
        <span className="personName">{person.name || person.username}</span>
        <span className="personHandle">@{person.username}</span>
      </span>
      {startingId === person.id && <span className="personHandle">Opening...</span>}
    </button>
  );

  return (
    <div className="modalOverlay newMessageOverlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modalBox newMessageBox" role="dialog" aria-modal="true" aria-label="New message">
        <div className="modalTopRow">
          <h2>New message</h2>
          <button type="button" className="modalCloseBtn" aria-label="Close" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </button>
        </div>

        <form
          className="newMessageSearch"
          onSubmit={(e) => { e.preventDefault(); if (results[0]) pick(results[0]); }}
        >
          <SearchIcon sx={{ fontSize: 20 }} />
          <input
            type="text"
            placeholder="Search by name or username"
            aria-label="Search by name or username"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setProblem(""); }}
            autoComplete="off"
            autoFocus
          />
        </form>

        {problem && <p className="newMessageNote" role="alert">{problem}</p>}

        <div className="newMessageList">
          {!term && recent.length > 0 && (
            <section>
              <h3>Recent</h3>
              <div className="recentRow">
                {recent.map((conv) => (
                  <button key={conv.id} type="button" className="recentPerson" onClick={() => onOpenConversation(conv)}>
                    <UserAvatar avatar_url={conv.other_avatar} name={conv.other_name} size={58} />
                    <span>{conv.other_name}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {!term && people.length > 0 && (
            <section>
              <h3>People on campus</h3>
              {people.map(personRow)}
            </section>
          )}

          {!term && recent.length === 0 && people.length === 0 && (
            <p className="newMessageNote">Type a name to find someone.</p>
          )}

          {searching && <p className="newMessageNote">Searching...</p>}
          {results.map(personRow)}
          {term && found?.query === term && results.length === 0 && (
            <p className="newMessageNote">Nobody found for "{term}". Check the spelling or try their username.</p>
          )}
        </div>
      </div>
    </div>
  );
}
