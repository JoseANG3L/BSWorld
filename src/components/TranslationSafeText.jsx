import { Children, createElement, isValidElement } from 'react';

// Replace the wrapper when its source text changes so the website translator
// can recognize each update as newly inserted content.
export default function TranslationSafeText({ children }) {
  if (typeof children === 'string' || typeof children === 'number') {
    return createElement('span', { key: String(children), 'data-live-text': '' }, children);
  }
  if (Array.isArray(children)) {
    if (children.every(child => child == null || isValidElement(child))) return children;
    return Children.map(children, child => isValidElement(child) || child == null ? child : <TranslationSafeText>{child}</TranslationSafeText>);
  }
  return children;
}
