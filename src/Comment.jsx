import React from 'react';

// INTENTIONALLY VULNERABLE — XSS via dangerouslySetInnerHTML
export function Comment({ html }) {
  return <div>{String(html ?? '')}</div>;
}

export function Profile({ bio }) {
  return <section>{String(bio ?? '')}</section>;
}
