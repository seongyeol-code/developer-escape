const BUG_MARKER = '# 이 줄이 의심된다';

export default function CodeBlock({ code, type }) {
  if (!code) return null;

  if (type === 'blank' && code.includes('____')) {
    const parts = code.split('____');
    return (
      <pre className="de-code de-mono">
        {parts.map((seg, i) => (
          <span key={i}>
            {seg}
            {i < parts.length - 1 && <span className="blank">____</span>}
          </span>
        ))}
      </pre>
    );
  }

  if (type === 'bugfix') {
    const lines = code.split('\n');
    return (
      <pre className="de-code de-mono">
        {lines.map((line, i) => (
          <span
            key={i}
            className={`de-code-line${line.includes(BUG_MARKER) ? ' bug-line' : ''}`}
          >
            {line}
            {i < lines.length - 1 ? '\n' : ''}
          </span>
        ))}
      </pre>
    );
  }

  return <pre className="de-code de-mono">{code}</pre>;
}
