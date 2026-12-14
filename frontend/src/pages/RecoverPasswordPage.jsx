import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout';
import { fetchSecurityQuestions, recoverPassword } from '../api/authApi';

export default function RecoverPasswordPage() {
  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionsError, setQuestionsError] = useState('');

  const [username, setUsername] = useState('');
  const [questId, setQuestId] = useState('');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadQuestions = useCallback(async () => {
    setLoadingQuestions(true);
    setQuestionsError('');
    try {
      const list = await fetchSecurityQuestions();
      setQuestions(Array.isArray(list) ? list : []);
    } catch (err) {
      setQuestionsError(err?.message || 'Unable to load security questions.');
    } finally {
      setLoadingQuestions(false);
    }
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  function validateForm() {
    const errors = {};
    if (!username.trim()) {
      errors.username = 'Username is required.';
    }
    if (!questId) {
      errors.questId = 'Please select your security question.';
    }
    if (!securityAnswer.trim()) {
      errors.securityAnswer = 'Security answer is required.';
    }
    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'New password must be at least 8 characters.';
    } else if (newPassword.length > 72) {
      errors.newPassword = 'New password must be at most 72 characters.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError('');
    setSuccessMessage('');

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const result = await recoverPassword({
        username: username.trim(),
        questId,
        securityAnswer,
        newPassword,
      });
      setSuccessMessage(
        result?.message || 'Password has been reset successfully. You may now sign in.'
      );
      setSecurityAnswer('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setServerError(err?.message || 'Unable to recover password. Please verify your details.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <section className="mx-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recover Password</h1>
          <p className="mt-1 text-sm text-slate-600">
            Verify your username and security question to set a new password.
          </p>
        </div>

        {questionsError && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>{questionsError}</span>
            <button
              type="button"
              onClick={loadQuestions}
              className="rounded-md bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-200"
            >
              Retry
            </button>
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {serverError}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-800"
          >
            <p className="font-semibold">{successMessage}</p>
            <div className="mt-3">
              <Link
                to="/login"
                className="inline-flex items-center rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Return to Sign In
              </Link>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="recover-username" className="block text-sm font-medium text-slate-700">
              Username
            </label>
            <input
              id="recover-username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) {
                  setFieldErrors((prev) => ({ ...prev, username: '' }));
                }
              }}
              placeholder="Enter your username"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {fieldErrors.username && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.username}</p>
            )}
          </div>

          <div>
            <label htmlFor="security-question" className="block text-sm font-medium text-slate-700">
              Security Question
            </label>
            <select
              id="security-question"
              name="questId"
              value={questId}
              disabled={loadingQuestions}
              onChange={(e) => {
                setQuestId(e.target.value);
                if (fieldErrors.questId) {
                  setFieldErrors((prev) => ({ ...prev, questId: '' }));
                }
              }}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              <option value="">
                {loadingQuestions ? 'Loading security questions...' : 'Select a security question'}
              </option>
              {questions.map((q) => (
                <option key={q.questId} value={q.questId}>
                  {q.question}
                </option>
              ))}
            </select>
            {fieldErrors.questId && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.questId}</p>
            )}
          </div>

          <div>
            <label htmlFor="security-answer" className="block text-sm font-medium text-slate-700">
              Security Answer
            </label>
            <input
              id="security-answer"
              name="securityAnswer"
              type="text"
              value={securityAnswer}
              onChange={(e) => {
                setSecurityAnswer(e.target.value);
                if (fieldErrors.securityAnswer) {
                  setFieldErrors((prev) => ({ ...prev, securityAnswer: '' }));
                }
              }}
              placeholder="Enter your recovery answer"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {fieldErrors.securityAnswer && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.securityAnswer}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-slate-700">
                New Password
              </label>
              <input
                id="new-password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword) {
                    setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                  }
                }}
                placeholder="At least 8 characters"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {fieldErrors.newPassword && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.newPassword}</p>
              )}
            </div>

            <div>
              <label htmlFor="confirm-password" className="block text-sm font-medium text-slate-700">
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                  }
                }}
                placeholder="Re-enter new password"
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {fieldErrors.confirmPassword && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || loadingQuestions}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Resetting Password...' : 'Reset Password'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
            &larr; Back to Sign In
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
