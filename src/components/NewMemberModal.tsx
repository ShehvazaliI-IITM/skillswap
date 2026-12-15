import { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { APP_CONFIG } from '../config';

interface NewMemberModalProps {
  onCreateMember: (input: {
    name: string;
    major: string;
    bio: string;
    avatarColor: string;
  }) => { ok: true } | { ok: false; error: string };
  onClose: () => void;
}

const AVATAR_COLORS = [
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#E11D48',
  '#059669',
];

export function NewMemberModal({
  onCreateMember,
  onClose,
}: NewMemberModalProps) {
  const [name, setName] = useState('');
  const [major, setMajor] = useState('');
  const [bio, setBio] = useState('');
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = onCreateMember({ name, major, bio, avatarColor });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-member-title"
    >
      <div className="modal">
        <div className="modal-header">
          <div>
            <div className="badges-row" style={{ marginBottom: 6 }}>
              <span className="badge badge-success">
                +{APP_CONFIG.startingCredits} Starting Credits
              </span>
            </div>
            <h2 id="new-member-title" className="section-title">
              Join SkillSwap as New Member
            </h2>
            <p className="section-subtitle">
              Create a student profile with {APP_CONFIG.startingCredits} fresh
              time credits
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <div className="alert-body">{error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field" style={{ marginBottom: 12 }}>
            <label htmlFor="new-member-name">Full Name</label>
            <input
              id="new-member-name"
              type="text"
              className="input"
              placeholder="e.g. Riya Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="field" style={{ marginBottom: 12 }}>
            <label htmlFor="new-member-major">Major / Department</label>
            <input
              id="new-member-major"
              type="text"
              className="input"
              placeholder="e.g. Data Science (Sophomore)"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
            />
          </div>

          <div className="field" style={{ marginBottom: 12 }}>
            <label htmlFor="new-member-bio">Short Bio (optional)</label>
            <textarea
              id="new-member-bio"
              rows={2}
              className="textarea"
              placeholder="Skills you want to teach or learn..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          <div className="field" style={{ marginBottom: 18 }}>
            <label>Profile Accent Color</label>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Select color ${c}`}
                  onClick={() => setAvatarColor(c)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    backgroundColor: c,
                    border:
                      avatarColor === c
                        ? '3px solid var(--text)'
                        : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <UserPlus size={16} />
              Create Member (+10 Credits)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
