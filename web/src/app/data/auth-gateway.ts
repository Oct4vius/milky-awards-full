export abstract class AuthGateway {
  abstract isSignedIn(): Promise<boolean>;
  /** Runs when the session ends for any reason, including in another tab. */
  abstract onSignOut(listener: () => void): void;
  /** Leaves the page to sign in with Discord. */
  abstract signInWithDiscord(): Promise<void>;
  abstract signOut(): Promise<void>;
}
