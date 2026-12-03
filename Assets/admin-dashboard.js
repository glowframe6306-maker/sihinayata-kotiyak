(function () {
  const button = document.getElementById('logout');
  const status = document.getElementById('logout-status');

  button.addEventListener('click', async function () {
    button.disabled = true;
    status.textContent = 'Signing out…';

    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: '{}'
      });

      if (!response.ok) {
        throw new Error('Sign-out failed.');
      }
      const result = await response.json();
      if (result.signedOut !== true) throw new Error('Sign-out failed.');

      window.location.replace('/adminportal');
    } catch (error) {
      status.textContent = 'Sign-out is temporarily unavailable. Please try again.';
      button.disabled = false;
    }
  });
}());
