import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLang } from '../contexts/LanguageContext';
import { getPublicProfile } from '../services/publicProfileService';
import { getUserBySlug } from '../services/userService';
import { getOwnerPublicProperties } from '../services/propertyService';
import { phoneDigits, resolvePublicPage } from '../features/owner-public/presets';
import OwnerPublicView from '../components/OwnerPublicView';
import { ErrorState } from '../components/StateViews';
import { LogoMark } from '../components/Logo';
import type { Property, PublicProfile } from '../types';

/**
 * /p/:slug — truly public owner page (2 Jan 2027).
 * Reads the sanitized publicProfiles/{slug} mirror (signed-out OK,
 * contact values only when the owner switched them on). Pages saved
 * before the mirror existed fall back to the legacy users-doc read,
 * which still needs sign-in — the owner re-saving in Settings
 * publishes the mirror and makes the page public for everyone.
 * Legacy fallback never exposes email/phone: only a WhatsApp number
 * the owner already published in socialLinks is carried over.
 */
export default function OwnerPublicPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useLang();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'private' | 'missing' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!slug) { setState('missing'); return; }
    let cancelled = false;
    setState('loading');
    (async () => {
      try {
        let found = await getPublicProfile(slug.toLowerCase()).catch(() => null);
        if (!found) {
          // Legacy page (no mirror yet). Signed-out this read is
          // denied by rules — that means "not published", not error.
          const user = await getUserBySlug(slug.toLowerCase()).catch(() => null);
          if (user?.ownerSettings?.enabled) {
            const page = resolvePublicPage(user.ownerSettings, user);
            found = {
              slug: slug.toLowerCase(),
              ownerId: user.id,
              enabled: true,
              displayName: user.ownerSettings.displayName || user.name,
              headline: page.headline,
              bio: user.ownerSettings.bio || undefined,
              location: page.location,
              coverImage: page.coverImage,
              logoImage: page.logoImage,
              memberSince: user.createdAt || undefined,
              services: page.services,
              areas: page.areas,
              socialLinks: page.socialLinks,
              whatsapp: page.showWhatsApp
                ? phoneDigits(user.ownerSettings.socialLinks?.whatsapp) || undefined
                : undefined,
              publicPage: page,
            };
          } else if (user) {
            if (!cancelled) setState('private');
            return;
          }
        }
        if (cancelled) return;
        if (!found) { setState('missing'); return; }
        setProfile(found);
        setState('ready');
        if (found.publicPage?.showListings !== false) {
          const props = await getOwnerPublicProperties(found.ownerId).catch(() => []);
          if (!cancelled) setProperties(props);
        }
      } catch (err) {
        console.error('Error fetching owner page:', err);
        if (!cancelled) setState('error');
      }
    })();
    return () => { cancelled = true; };
  }, [slug, reloadKey]);

  if (state === 'loading') return <div className="loading-center"><div className="spinner" /></div>;
  if (state === 'error') {
    return (
      <div className="container page">
        <ErrorState message={t('opPageNotFoundHint')} onRetry={() => setReloadKey(k => k + 1)} />
      </div>
    );
  }
  if (state !== 'ready' || !profile) {
    return (
      <div className="container page op-state">
        <LogoMark size={48} />
        <h1>{state === 'private' ? t('opPagePrivate') : t('opPageNotFound')}</h1>
        <p>{state === 'private' ? t('opPagePrivateHint') : t('opPageNotFoundHint')}</p>
        <Link to="/" className="btn btn-primary">{t('opBackHome')}</Link>
      </div>
    );
  }
  return <OwnerPublicView profile={profile} properties={properties} />;
}
