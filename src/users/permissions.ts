export const RESOURCES = [
  { key: 'menu-categories', name: 'Categories' },
  { key: 'menu-items', name: 'Menu Items' },
  { key: 'menu-addons', name: 'Menu Add-ons' },
  { key: 'modules', name: 'Outlets' },
  { key: 'sliders', name: 'Sliders' },
  { key: 'hero-sections', name: 'Hero Sections' },
  { key: 'why-choose-us', name: 'Why Choose Us' },
  { key: 'story-sections', name: 'Our Story' },
  { key: 'about-us', name: 'About Us' },
  { key: 'promotions', name: 'Promotions' },
  { key: 'galleries', name: 'Galleries' },
  { key: 'legal-contents', name: 'Legal Content' },
  { key: 'outlet-contacts', name: 'Contact Details' },
  { key: 'global-locations', name: 'Locations' },
  { key: 'social-links', name: 'Social Links' },
] as const;

export const ACTIONS = ['view', 'create', 'edit', 'delete'] as const;
export const PERMISSIONS = RESOURCES.flatMap((resource) =>
  ACTIONS.filter(
    (action) =>
      resource.key !== 'about-us' || action === 'view' || action === 'edit',
  ).map((action) => `${resource.key}.${action}`),
);

export function hasPermission(
  user: { role: string; permissions?: string[] },
  permission: string,
) {
  return (
    user.role === 'admin' || Boolean(user.permissions?.includes(permission))
  );
}
