import { useEffect, useState } from 'react';

type HealthStatus = 'loading' | 'ok' | 'error';

function App() {
  const [status, setStatus] = useState<HealthStatus>('loading');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(() => setStatus('ok'))
      .catch(() => setStatus('error'));
  }, []);

  const message = {
    loading: 'Connecting to server...',
    ok: 'Server is up and running.',
    error: 'Could not reach the server.',
  }[status];

  return (
    <div>
      <h1>AI Reading Tool</h1>
      <p>{message}</p>
    </div>
  );
}

export default App;
