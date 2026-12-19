// Small shared pieces.

// Shows a green success or red error box. `message` looks like { type: 'error', text: '...' }
export function Message({ message }) {
  if (!message) return null;
  return <div className={'message ' + message.type}>{message.text}</div>;
}

// Round badge with the person's first letter. The colour comes from the name,
// so the same person always gets the same colour.
export function Avatar({ name = '?', size = 40 }) {
  const hue = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) * 37 % 360;
  const style = {
    width: size,
    height: size,
    fontSize: size * 0.42,
    background: `hsl(${hue} 80% 92%)`,
    color: `hsl(${hue} 55% 32%)`,
  };
  return <span className="avatar" style={style}>{name.charAt(0).toUpperCase()}</span>;
}