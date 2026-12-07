<script lang="ts">
  import { login } from '$lib/stores/auth';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  
  const handleSteamLogin = () => {
    const origin = window.location.origin;
    const steamLoginUrl = new URL('https://steamcommunity.com/openid/login');
    const params = new URLSearchParams({
      'openid.ns': 'http://specs.openid.net/auth/2.0',
      'openid.mode': 'checkid_setup',
      'openid.return_to': `${origin}/auth/steam/callback`,
      'openid.realm': origin,
      'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
      'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select'
    });
    
    const authUrl = `${steamLoginUrl.toString()}?${params.toString()}`;
    const loginWindow = window.open(
      authUrl,
      'Steam Login',
      'width=800,height=600,status=0,location=0,menubar=0'
    );

    if (!loginWindow) {
      window.location.href = authUrl;
    }
  };

  // Add message event listener
  onMount(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;

      if (event.data?.type === 'STEAM_AUTH_SUCCESS') {
        if (event.data.data?.user && event.data.data?.jwt) {
          login(event.data.data.user, event.data.data.jwt);
        }
        // Refresh the page after successful login
        window.location.reload();
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  });
</script>

<button class="steam-login" on:click={handleSteamLogin}>
  <svg class="steam-icon" viewBox="0 0 24 24">
    <path fill="currentColor" d="M12 0C5.4 0 0 5.4 0 12c0 5.5 4.7 10.2 10.2 11.6L8.4 19c-.5-.8-.7-1.7-.7-2.7 0-2.8 2.3-5.1 5.1-5.1.1 0 .3 0 .4.1l2.6-3.8c0-2.8 2.3-5.1 5.1-5.1 2.8 0 5.1 2.3 5.1 5.1 0 2.8-2.3 5.1-5.1 5.1h-.1l-3.7 2.6c0 .1.1.3.1.4 0 2.8-2.3 5.1-5.1 5.1-2.1 0-3.9-1.3-4.7-3.1L4.9 20C2 18.1 0 15.2 0 12 0 5.4 5.4 0 12 0z"/>
  </svg>
  Sign in with Steam
</button>

<style>
  .steam-login {
    display: flex;
    align-items: center;
    gap: var(--spacing-3);
    background: #171a21;
    color: white;
    border: none;
    padding: var(--spacing-3) var(--spacing-4);
    border-radius: var(--radius-md);
    font-size: var(--font-size-base);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .steam-login:hover {
    background: #1b2838;
  }

  .steam-icon {
    width: 24px;
    height: 24px;
  }
</style> 