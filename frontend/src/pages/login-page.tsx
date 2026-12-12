import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button.js';
import { TextField } from '../components/ui/TextField.js';
import { useToast } from '../components/toast/ToastContext.js';
import { AuthCard } from '../features/auth/AuthCard.js';
import { useAuth } from '../features/auth/auth-context.js';
import { validateLogin } from '../features/auth/auth-validation.js';
import { getErrorMessage } from '../lib/errors.js';
import { firstName } from '../lib/format.js';
import { useForm } from '../lib/use-form.js';
import { useDocumentTitle } from '../hooks/use-document-title.js';

export function LoginPage() {
  useDocumentTitle('Sign in');
  const { signIn } = useAuth();
  const toast = useToast();
  const form = useForm({ email: '', password: '' }, validateLogin);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !form.submit()) return;

    setSubmitting(true);
    try {
      const user = await signIn(form.values.email.trim(), form.values.password);
      toast.success(`Welcome back, ${firstName(user.name)}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to browse events and manage your bookings."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-medium text-white underline-offset-4 transition hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.values.email}
          onChange={(event) => form.setValue('email', event.target.value)}
          onBlur={() => form.touch('email')}
          error={form.errorFor('email')}
          disabled={submitting}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={form.values.password}
          onChange={(event) => form.setValue('password', event.target.value)}
          onBlur={() => form.touch('password')}
          error={form.errorFor('password')}
          disabled={submitting}
        />
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthCard>
  );
}
