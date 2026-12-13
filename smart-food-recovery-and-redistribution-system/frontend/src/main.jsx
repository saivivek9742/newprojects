import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const ROLES = ["Donor", "Volunteer", "NGO", "Animal Organization", "Organic Recovery Organization"];

// The token is kept in memory only, so refreshing the page logs you out
async function api(path, token, body) {
  const isForm = body instanceof FormData;
  const res = await fetch("/api" + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(token && { Authorization: "Bearer " + token }),
      ...(body && !isForm && { "Content-Type": "application/json" }),
    },
    body: body && (isForm ? body : JSON.stringify(body)),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

function Login({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    try {
      onLogin(await api(isNew ? "/register" : "/login", null, Object.fromEntries(new FormData(e.target))));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form onSubmit={submit}>
      <h2>{isNew ? "Register" : "Log in"}</h2>
      {isNew && <input name="name" placeholder="Name" required />}
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password" minLength={8} required />
      {isNew && <select name="role">{ROLES.map((r) => <option key={r}>{r}</option>)}</select>}
      <button>Submit</button>
      <p>{error}</p>
      <button type="button" onClick={() => setIsNew(!isNew)}>{isNew ? "I have an account" : "Create account"}</button>
    </form>
  );
}

function Dashboard({ token, user }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const load = () => api("/donations", token).then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function send(path, body, form) {
    try {
      await api(path, token, body);
      setError("");
      form?.reset();
    } catch (e) {
      setError(e.message);
    }
    load();
  }

  return (
    <>
      <h2>{user.name} ({user.role})</h2>
      {user.role === "Donor" && (
        <form onSubmit={(e) => { e.preventDefault(); send("/donations", new FormData(e.target), e.target); }}>
          <input name="title" placeholder="Food item" required />
          <input name="quantity" placeholder="Quantity" required />
          <input name="address" placeholder="Pickup address" required />
          <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
          <button>Post donation</button>
        </form>
      )}
      <p>{error}</p>
      {items.map((d) => (
        <article key={d.id}>
          {d.photo && <img src={d.photo} alt={d.title} />}
          <h3>{d.title}</h3>
          <p>{d.quantity} · {d.address}</p>
          <b>{d.status}</b>
          {user.role !== "Donor" && d.status === "POSTED" && (
            <button onClick={() => send(`/donations/${d.id}/claim`, {})}>Claim</button>
          )}
        </article>
      ))}
    </>
  );
}

function App() {
  const [auth, setAuth] = useState(null);
  return (
    <>
      <h1>Smart Food Recovery</h1>
      <p>Connecting surplus food with people who can use it. Check food safety yourself; this app does not certify it.</p>
      {auth ? <><button onClick={() => setAuth(null)}>Log out</button><Dashboard {...auth} /></> : <Login onLogin={setAuth} />}
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
