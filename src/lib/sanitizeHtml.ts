import DOMPurify from 'isomorphic-dompurify';

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (
    node.nodeType === 1 &&
    typeof node.getAttribute === 'function' &&
    typeof node.setAttribute === 'function' &&
    node.getAttribute('target') === '_blank'
  ) {
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

/**
 * Sanitise une chaîne HTML en supprimant les scripts et les éléments dangereux.
 * À utiliser AVANT de passer du contenu à dangerouslySetInnerHTML.
 *
 * Configuration conservatrice pour une plateforme de vote :
 * - Supprime tous les <script>, onerror, javascript: URLs
 * - Autorise les balises de mise en forme de base
 */
export function sanitizeHtml(dirty: string | undefined | null): string {
  if (!dirty) return '';
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li',
      'a', 'img',
      'blockquote', 'code', 'pre',
      'table', 'thead', 'tbody', 'tr', 'td', 'th',
      'div', 'span', 'hr',
    ],
    ALLOWED_ATTR: [
      'href', 'title', 'target', 'rel',
      'src', 'alt', 'width', 'height',
      'class', 'id',
      'align',
    ],
    FORCE_BODY: true,
  });
}
