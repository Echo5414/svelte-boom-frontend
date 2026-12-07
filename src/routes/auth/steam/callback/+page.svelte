<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { login } from '$lib/stores/auth';

  const STRAPI_URL = import.meta.env.VITE_STRAPI_URL;
  let statusMessage = 'Processing Steam login...';

  onMount(async () => {
    const params = new URLSearchParams(window.location.search);
    const claimedId = params.get('openid.claimed_id') || params.get('openid.identity');

    if (!claimedId) {
      statusMessage = 'Missing Steam login response.';
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(
          {
            type: 'STEAM_AUTH_ERROR',
            error: 'Missing Steam ID'
          },
          window.location.origin
        );
        window.close();
        return;
      }

      goto('/login?error=no-steam-id');
      return;
    }

    try {
      const response = await fetch(`${STRAPI_URL}/api/auth/steam/callback?${params.toString()}`, {
        method: 'GET',
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`Authentication failed: ${response.status}`);
      }

      const data = await response.json();

      if (!data.jwt || !data.user) {
        throw new Error('Invalid authentication response');
      }

      // Store the auth data
      login(data.user, data.jwt);

      if (window.opener && !window.opener.closed) {
        // Send message to parent window
        window.opener.postMessage(
          {
            type: 'STEAM_AUTH_SUCCESS',
            data
          },
          window.location.origin
        );

        // Close the popup
        window.close();
        return;
      }

      // Direct navigation / popup-blocker fallback
      goto('/');
    } catch (error) {
      console.error('Steam auth error:', error);
      const message = error instanceof Error ? error.message : 'Authentication failed';
      statusMessage = `Login failed: ${message}`;

      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(
          {
            type: 'STEAM_AUTH_ERROR',
            error: message
          },
          window.location.origin
        );
        window.close();
        return;
      }

      goto('/login?error=steam-auth-failed');
    }
  });
</script>

<div class="callback-container">
  <div class="loading-text">{statusMessage}</div>
</div>

<style>
  .callback-container {
    width: 100%;
    height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: var(--color-background);
  }

  .loading-text {
    color: var(--color-text-primary);
    font-size: var(--font-size-lg);
  }
</style>
