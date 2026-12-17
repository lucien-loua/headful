import { useState } from "react";
import { X, Save } from "lucide-react";
import "./settings.css";

export function SettingsForm({ user, onClose }: { user: User; onClose: () => void }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await fetch("/api/settings", { method: "POST", body: JSON.stringify({ name, email }) });
    } catch (e) {
      setName("");
      setEmail("");
    }
    setSaving(false);
  }

  return (
    <div className="panel">
      <div className="header">
        <h2>Account settings for your personal workspace and team</h2>
        <button className="close" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      <div className="inner">
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <p className="usage">{user.creditsUsed} / {user.creditsTotal} credits used</p>
      </div>

      <div className="role" onClick={() => setMenuOpen(!menuOpen)}>
        Role: {user.role}
      </div>
      <ul className={menuOpen ? "menu open" : "menu"}>
        <li onClick={() => setMenuOpen(false)}>Admin</li>
        <li onClick={() => setMenuOpen(false)}>Member</li>
      </ul>

      <button className="save" onClick={save}>
        {saving ? <span className="spinner" /> : <><Save size={16} /> Save changes</>}
      </button>
    </div>
  );
}
