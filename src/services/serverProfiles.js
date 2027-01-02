const networks = {
  Discord: ['discord.gg', 'discord.com', 'discordapp.com'],
  Telegram: ['t.me', 'telegram.me'],
  WhatsApp: ['whatsapp.com', 'wa.me'],
  YouTube: ['youtube.com', 'youtu.be'],
  Instagram: ['instagram.com'],
  Facebook: ['facebook.com', 'fb.com'],
  TikTok: ['tiktok.com'],
  X: ['x.com', 'twitter.com'],
  Twitch: ['twitch.tv'],
  GitHub: ['github.com']
};

export function serverUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export function serverImageLinkError(value) {
  const url = serverUrl(value);
  if (!url) return 'Usa un enlace de imagen que empiece por https://.';
  if (/\.(mp4|webm|mov|avi|mkv|m4v|ogg|wmv|flv)$/i.test(url.pathname) ||
      /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(url.hostname)) {
    return 'Usa un enlace directo a una imagen. Los vídeos no son compatibles.';
  }
  return '';
}

function networkName(url) {
  return Object.keys(networks).find(name => networks[name].some(domain =>
    url.hostname === domain || url.hostname.endsWith('.' + domain)
  ));
}

// The public stats address can also point to server management or player-specific pages.
// Only use it as a fallback when it identifies a social network.
export function serverLinks(links, publicLink) {
  const urls = links.map(serverUrl).filter(Boolean);
  if (!urls.length) {
    const fallback = serverUrl(publicLink);
    if (fallback && networkName(fallback) && !publicLink.includes('${')) urls.push(fallback);
  }
  return urls.map(url => ({ href: url.href, name: networkName(url) || url.hostname }));
}

export function profileFields({ description, creators, links, images, banner = '' }) {
  return {
    banner: banner.trim(),
    description: description.trim(),
    creators: creators.map(({ uid, nombre }) => ({ uid: uid || null, nombre: nombre.trim() })),
    links: [...new Set(links.map(link => link.trim()).filter(Boolean))],
    images: [...new Set(images.map(image => image.trim()).filter(Boolean))]
  };
}

export function profileChanges(previous, next) {
  const current = profileFields(previous);
  return Object.fromEntries(Object.entries(profileFields(next)).filter(([key, value]) =>
    JSON.stringify(value) !== JSON.stringify(current[key])
  ));
}

export async function resolveCreators(creators, getProfile) {
  return Promise.all(creators.filter(item => typeof item?.nombre === 'string' && item.nombre.trim()).map(async item => {
    const uid = typeof item.uid === 'string' ? item.uid : null;
    const user = uid && await getProfile(uid);
    return { uid, nombre: user?.nombre || item.nombre.trim(), imagen: user?.imagen, registered: Boolean(user) };
  }));
}

export async function readServerProfile(client, id, getProfile, getPublicLink) {
  const { data, error } = await client.from('server_profiles')
    .select('description,creators,links,images,banner').eq('server_id', id).maybeSingle();
  if (error) throw error;
  if (!data) {
    // Only seed a new profile. Removing an imported link is an intentional edit.
    const links = serverLinks([], await getPublicLink?.()).map(link => link.href);
    return { description: '', creators: [], links, images: [], banner: '' };
  }
  const creators = await resolveCreators(data.creators, getProfile);
  return { ...data, creators, links: data.links.filter(serverUrl), images: data.images.filter(serverUrl), banner: serverUrl(data.banner) ? data.banner : '' };
}

export async function suggestedProfile(profile, changes, getProfile) {
  return {
    banner: changes.banner === '' || serverUrl(changes.banner) ? changes.banner : profile.banner,
    description: changes.description ?? profile.description,
    creators: changes.creators ? await resolveCreators(changes.creators, getProfile) : profile.creators,
    links: changes.links ? changes.links.filter(serverUrl) : profile.links,
    images: changes.images ? changes.images.filter(serverUrl) : profile.images
  };
}

export async function submitServerProfile(client, { server, profile, fields, suggest, reviewId }) {
  if (reviewId) return reviewSuggestion(client, reviewId, profileFields(fields));
  const { error } = suggest
    ? await client.from('server_profile_suggestions').insert({
      server_id: server.id, server_name: server.name, changes: profileChanges(profile, fields)
    })
    : await client.from('server_profiles').upsert({ server_id: server.id, ...profileFields(fields) });
  if (error) throw error;
}

export async function reviewSuggestion(client, id, profile = null) {
  const { error } = await client.rpc('review_server_suggestion', { p_id: id, p_profile: profile });
  if (error) throw error;
}
