import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button.js';
import { TextField } from '../components/ui/TextField.js';
import { useToast } from '../components/toast/ToastContext.js';
import { AuthCard } from '../features/auth/AuthCard.js';
import { useAuth } from '../features/auth/auth-context.js';
import { validateRegister } from '../features/auth/auth-validation.js';
import { getErrorMessage } from '../lib/errors.js';
import { useForm } from '../lib/use-form.js';
import { useDocumentTitle } from '../hooks/use-document-title.js';

export function RegisterPage() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const toast = useToast();
  const form = useForm({ name: '', email: '', password: '' }, validateRegister);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !form.submit()) return;

    setSubmitting(true);
    try {
      await register({
        name: form.values.name.trim(),
        email: form.values.email.trim(),
        password: form.values.password,
      });
      toast.success('Account created. You are signed in.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Book tickets to the events you love in a few clicks."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-white underline-offset-4 transition hover:underline">
            Sign in instead
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="Name"
          autoComplete="name"
          placeholder="Asha Rao"
          value={form.values.name}
          onChange={(event) => form.setValue('name', event.target.value)}
          onBlur={() => form.touch('name')}
          error={form.errorFor('name')}
          disabled={submitting}
        />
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
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hint="Use 8 to 72 characters"
          value={form.values.password}
          onChange={(event) => form.setValue('password', event.target.value)}
          onBlur={() => form.touch('password')}
          error={form.errorFor('password')}
          disabled={submitting}
        />
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthCard>
  );
}
