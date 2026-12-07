(function () {
  const form = document.getElementById('login');
  const username = document.getElementById('username');
  const password = document.getElementById('password');
  const submit = document.getElementById('submit');
  const status = document.getElementById('status');
  document.getElementById('show').addEventListener('click', function () {
    const reveal = password.type === 'password';
    password.type = reveal ? 'text' : 'password';
    this.textContent = reveal ? 'Hide' : 'Show';
  });
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    submit.disabled = true;
    submit.textContent = 'Signing in…';
    status.textContent = '';
    try {
      const response = await fetch('/api/committee-admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.value, password: password.value })
      });
      const result = await response.json();
      if (!response.ok || result.authenticated !== true) throw new Error(result.error || 'The username or password is incorrect.');
      window.location.assign('/committee-admin/dashboard');
    } catch (error) {
      status.textContent = error.message;
      password.value = '';
      submit.disabled = false;
      submit.textContent = 'Sign in';
    }
  });
}());
