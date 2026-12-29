import { inject, Injectable } from '@angular/core';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { AppError } from '../app-error';
import { AuthGateway } from '../auth-gateway';
import { SUPABASE } from './client';

@Injectable()
export class SupabaseAuthGateway extends AuthGateway {
  private readonly auth = inject(SUPABASE).auth;

  override async isSignedIn(): Promise<boolean> {
    // Fails when Discord sends the visitor back without permission.
    const { error: redirectError } = await this.auth.initialize();
    const { data, error } = await this.auth.getSession();
    if (data.session) return true;
    if (isAuthRetryableFetchError(error)) throw new AppError('network', { cause: error });
    if (redirectError) throw new AppError('sign_in_failed', { cause: redirectError });
    return false;
  }

  override onSignOut(listener: () => void): void {
    this.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') listener();
    });
  }

  override async signInWithDiscord(): Promise<void> {
    const { error } = await this.auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo: `${location.origin}/entrar` },
    });
    if (error) throw new AppError('sign_in_failed', { cause: error });
  }

  override async signOut(): Promise<void> {
    // Only this device: signing out here should not close the session on the phone.
    await this.auth.signOut({ scope: 'local' });
  }
}
