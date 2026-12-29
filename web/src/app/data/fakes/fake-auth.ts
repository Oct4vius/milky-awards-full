import { AuthGateway } from '../auth-gateway';

export class FakeAuthGateway extends AuthGateway {
  private readonly listeners: (() => void)[] = [];
  signInRequests = 0;

  constructor(public signedIn = true) {
    super();
  }

  override async isSignedIn(): Promise<boolean> {
    return this.signedIn;
  }

  override onSignOut(listener: () => void): void {
    this.listeners.push(listener);
  }

  override async signInWithDiscord(): Promise<void> {
    this.signInRequests++;
  }

  override async signOut(): Promise<void> {
    this.signedIn = false;
    this.listeners.forEach((listener) => listener());
  }
}
