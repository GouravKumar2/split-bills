// Small shared pieces.

// Shows a green success or red error box. `message` looks like { type: 'error', text: '...' }
export function Message({ message }) {
  if (!message) return null;
  return <div className={'message ' + message.type}>{message.text}</div>;
}
