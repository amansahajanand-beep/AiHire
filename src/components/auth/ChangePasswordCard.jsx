import { useState } from 'react';
import { changePassword } from '../../api/auth';
import PasswordEyeButton from './PasswordEyeButton';
import { PASSWORD_INPUT_PROPS } from './passwordInputProps';

const inputClass =
  'w-full h-10 px-3 text-ui text-slate-900 placeholder:text-slate-500 border border-slate-200 rounded-xl bg-white shadow-[0_1px_2px_rgba(18,18,28,0.03)] focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400';

const empty = { currentPassword: '', password: '', confirmPassword: '' };

/** Lets a signed-in user change their password by confirming the current one. */
export default function ChangePasswordCard() {
  const [form, setForm] = useState(empty);
  // Each field has its own eye, so showing one password does not reveal the others.
  const [show, setShow] = useState({ currentPassword: false, password: false, confirmPassword: false });
  const toggle = (name) => setShow((s) => ({ ...s, [name]: !s[name] }));
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setSuccess(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    if (form.password.length < 6) {
      setError('New password must be at least 6 characters');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('New passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await changePassword(form);
      setForm(empty);
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Could not update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(18,18,28,0.04)] overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-100">
        <h2 className="card-title">Change Password</h2>
        <p className="text-meta text-slate-500 mt-1">Confirm your current password to set a new one.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-6 max-w-lg">
        <div>
          <label className="field-label block mb-1.5">Current Password</label>
          <div className="relative">
            <input
              name="currentPassword"
              type={show.currentPassword ? 'text' : 'password'}
              {...PASSWORD_INPUT_PROPS}
              value={form.currentPassword}
              onChange={handleChange}
              autoComplete="current-password"
              className={`${inputClass} pr-10`}
            />
            <PasswordEyeButton shown={show.currentPassword} onToggle={() => toggle('currentPassword')} />
          </div>
        </div>
        <div>
          <label className="field-label block mb-1.5">New Password</label>
          <div className="relative">
            <input
              name="password"
              type={show.password ? 'text' : 'password'}
              {...PASSWORD_INPUT_PROPS}
              value={form.password}
              onChange={handleChange}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              className={`${inputClass} pr-10`}
            />
            <PasswordEyeButton shown={show.password} onToggle={() => toggle('password')} />
          </div>
        </div>
        <div>
          <label className="field-label block mb-1.5">Confirm New Password</label>
          <div className="relative">
            <input
              name="confirmPassword"
              type={show.confirmPassword ? 'text' : 'password'}
              {...PASSWORD_INPUT_PROPS}
              value={form.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              className={`${inputClass} pr-10`}
            />
            <PasswordEyeButton shown={show.confirmPassword} onToggle={() => toggle('confirmPassword')} />
          </div>
        </div>
        {error && <p className="text-ui text-red-600">{error}</p>}
        {success && <p className="text-ui text-emerald-600">Password updated successfully.</p>}
        <button
          type="submit"
          disabled={loading || !form.currentPassword}
          className="btn-3d btn-primary-3d w-full sm:w-auto h-9 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-ui font-semibold"
        >
          {loading ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </section>
  );
}
