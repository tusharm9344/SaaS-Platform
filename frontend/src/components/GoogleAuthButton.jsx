import { useEffect, useRef } from 'react'

function GoogleAuthButton({ onCredential, onError }) {
  const buttonRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    let interval

    const initializeGoogle = () => {
      if (cancelled || !window.google || !buttonRef.current) {
        return false
      }

      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

      if (!clientId) {
        onError('Google OAuth Client ID is missing.')
        return true
      }

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (!cancelled) {
            onCredential(response.credential)
          }
        },
      })

      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: Math.min(360, buttonRef.current.clientWidth || 320),
      })

      return true
    }

    if (!initializeGoogle()) {
      interval = setInterval(() => {
        if (initializeGoogle()) {
          clearInterval(interval)
        }
      }, 200)
    }

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [onCredential, onError])

  return <div ref={buttonRef} className="auth-google-button" />
}

export default GoogleAuthButton
