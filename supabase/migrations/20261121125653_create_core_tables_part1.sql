/*
# BinaScan — Schéma principal (partie 1/2)

## Tables créées dans cette migration
1. `organizations` : organisations (immobilier, commune, entreprise, institution)
2. `building_types` : types de bâtiments configurables
3. `defect_categories` : catégories de défauts configurables
4. `profiles` : étend auth.users avec rôle, organisation, langue
5. `buildings` : bâtiments avec propriétaire et organisation
6. `building_access` : accès partagés (acheteur immobilier, experts)
7. `defects` : défauts déclarés sur les bâtiments (sans FK vers inspections)
8. `defect_photos` : photos jointes aux défauts
9. `ai_results` : résultats d'analyse IA des photos
*/

-- ============================================
-- ORGANIZATIONS
-- ============================================
CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'immobilier' CHECK (type IN ('immobilier','commune','institution','construction')),
  address text DEFAULT '',
  phone text DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- BUILDING TYPES
-- ============================================
CREATE TABLE IF NOT EXISTS building_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar text NOT NULL,
  name_fr text NOT NULL,
  created_at timestamptz DEFAULT now()
);

INSERT INTO building_types (name_ar, name_fr) VALUES
  ('سكني','Résidentiel'),
  ('إداري','Administratif'),
  ('تجاري','Commercial'),
  ('تعليمي','Éducatif'),
  ('صناعي','Industriel'),
  ('صحي','Santé')
ON CONFLICT DO NOTHING;

-- ============================================
-- DEFECT CATEGORIES
-- ============================================
CREATE TABLE IF NOT EXISTS defect_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar text NOT NULL,
  name_fr text NOT NULL,
  created_at timestamptz DEFAULT now()
);

INSERT INTO defect_categories (name_ar, name_fr) VALUES
  ('تشققات','Fissures'),
  ('رطوبة','Humidité'),
  ('تدهور مواد','Dégradation matériaux'),
  ('تشوهات مرئية','Déformations visibles'),
  ('عيوب صيانة','Défauts d''entretien')
ON CONFLICT DO NOTHING;

-- ============================================
-- PROFILES
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  role text NOT NULL DEFAULT 'particulier' CHECK (role IN ('particulier','technicien','ingenieur','gestionnaire','entreprise','admin')),
  organization_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  language text NOT NULL DEFAULT 'ar' CHECK (language IN ('ar','fr')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================
-- BUILDINGS
-- ============================================
CREATE TABLE IF NOT EXISTS buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type_id uuid REFERENCES building_types(id),
  address text DEFAULT '',
  city text DEFAULT '',
  floors int DEFAULT 1,
  year_built int,
  owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'stable' CHECK (status IN ('stable','monitoring','critical')),
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- BUILDING ACCESS
-- ============================================
CREATE TABLE IF NOT EXISTS building_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  access_type text NOT NULL DEFAULT 'view' CHECK (access_type IN ('view','evaluate')),
  granted_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  UNIQUE(building_id, user_id)
);

-- ============================================
-- DEFECTS (sans FK vers inspections — ajoutée dans migration 2)
-- ============================================
CREATE TABLE IF NOT EXISTS defects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  building_name text,
  type text NOT NULL DEFAULT '',
  category_id uuid REFERENCES defect_categories(id),
  category_name text DEFAULT '',
  location text DEFAULT '',
  description text DEFAULT '',
  priority text NOT NULL DEFAULT 'low' CHECK (priority IN ('low','medium','high')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','assigned','in_progress','resolved','rejected')),
  declared_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================
-- DEFECT PHOTOS
-- ============================================
CREATE TABLE IF NOT EXISTS defect_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  defect_id uuid NOT NULL REFERENCES defects(id) ON DELETE CASCADE,
  url text NOT NULL,
  caption text DEFAULT '',
  uploaded_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- AI RESULTS
-- ============================================
CREATE TABLE IF NOT EXISTS ai_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  defect_id uuid NOT NULL REFERENCES defects(id) ON DELETE CASCADE,
  photo_id uuid REFERENCES defect_photos(id) ON DELETE CASCADE,
  classification text DEFAULT '',
  confidence numeric DEFAULT 0,
  zone_detected text DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','approved','rejected')),
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_buildings_owner ON buildings(owner_id);
CREATE INDEX IF NOT EXISTS idx_buildings_org ON buildings(organization_id);
CREATE INDEX IF NOT EXISTS idx_defects_building ON defects(building_id);
CREATE INDEX IF NOT EXISTS idx_defects_declared_by ON defects(declared_by);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_building_access_user ON building_access(user_id);
