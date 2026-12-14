'use client';

import { Calculator } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SchemaForm } from '@/components/ui/form';
import { forgotSchema, loginSchema, resetSchema } from '@/schemas';
import { api } from '@/services/api';
import { useAuth } from '@/stores/auth';
import type { User } from '@/types';

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-1 flex items-center gap-2 font-bold">
          <Calculator className="h-5 w-5 text-primary" /> ProjectEstima
        </div>
        <h1 className="mb-4 text-lg font-semibold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function LoginScreen() {
  const router = useRouter();
  const set = useAuth((s) => s.set);
  return (
    <Frame title="Sign in">
      <SchemaForm
        schema={loginSchema}
        submitLabel="Sign in"
        fields={[
          { name: 'email', label: 'Email', type: 'email', wide: true },
          { name: 'password', label: 'Password', type: 'password', wide: true },
        ]}
        onSubmit={async (values) => {
          const { accessToken } = await api.post<{ accessToken: string }>('/auth/login', values);
          set({ token: accessToken });
          set({ user: await api.get<User>('/auth/me') });
          router.replace('/dashboard');
        }}
      />
      <Link href="/forgot-password" className="mt-3 block text-center text-sm text-primary">
        Forgot your password?
      </Link>
    </Frame>
  );
}

export function ForgotScreen() {
  const [sent, setSent] = useState('');
  return (
    <Frame title="Reset your password">
      {sent ? (
        <p className="text-sm">{sent}</p>
      ) : (
        <SchemaForm
          schema={forgotSchema}
          submitLabel="Send reset link"
          fields={[{ name: 'email', label: 'Email', type: 'email' }]}
          onSubmit={async (values) => setSent((await api.post<{ message: string }>('/auth/forgot-password', values)).message)}
        />
      )}
      <Link href="/login" className="mt-3 block text-center text-sm text-primary">
        Back to sign in
      </Link>
    </Frame>
  );
}

export function ResetScreen({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  return (
    <Frame title="Choose a new password">
      {done ? (
        <p className="text-sm">Your password was updated.</p>
      ) : (
        <SchemaForm
          schema={resetSchema}
          submitLabel="Update password"
          fields={[
            { name: 'password', label: 'New password', type: 'password', wide: true },
            { name: 'confirm', label: 'Confirm password', type: 'password', wide: true },
          ]}
          onSubmit={async ({ password }) => {
            await api.post('/auth/reset-password', { token, password });
            setDone(true);
          }}
        />
      )}
      <Link href="/login" className="mt-3 block text-center text-sm text-primary">
        Back to sign in
      </Link>
    </Frame>
  );
}
