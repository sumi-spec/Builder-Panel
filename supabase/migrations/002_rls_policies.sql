-- ============================================================================
-- BuildMore Builder Management Portal — Row Level Security (RLS) Policies
-- Requires Supabase Third-Party Auth configured with Firebase Project ID
-- ============================================================================

-- Helper functions extracting Firebase JWT claims
CREATE OR REPLACE FUNCTION public.firebase_uid()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT NULLIF(COALESCE(auth.jwt() ->> 'sub', auth.jwt() ->> 'user_id', ''), '');
$$;

CREATE OR REPLACE FUNCTION public.jwt_app_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT COALESCE(auth.jwt() ->> 'role', 'builder_owner');
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
  SELECT public.jwt_app_role() IN ('super_admin', 'buildmore_staff');
$$;

CREATE OR REPLACE FUNCTION public.can_access_builder(target_builder_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.builders b
      WHERE b.id = target_builder_id AND b.firebase_uid = public.firebase_uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.project_members pm
      WHERE pm.builder_id = target_builder_id
        AND pm.firebase_uid = public.firebase_uid()
        AND pm.invite_status = 'active'
    );
$$;

CREATE OR REPLACE FUNCTION public.can_access_project(target_project_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.projects p
      JOIN public.builders b ON b.id = p.builder_id
      WHERE p.id = target_project_id AND b.firebase_uid = public.firebase_uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.project_members pm
      WHERE pm.project_id = target_project_id
        AND pm.firebase_uid = public.firebase_uid()
        AND pm.invite_status = 'active'
    );
$$;

-- Enable RLS on EVERY exposed table
ALTER TABLE public.builders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_events ENABLE ROW LEVEL SECURITY; -- No client policies: service_role only

-- BUILDERS
CREATE POLICY builders_select ON public.builders
  FOR SELECT USING (public.can_access_builder(id));

CREATE POLICY builders_insert_owner ON public.builders
  FOR INSERT WITH CHECK (firebase_uid = public.firebase_uid() OR public.is_admin());

CREATE POLICY builders_update_owner_or_admin ON public.builders
  FOR UPDATE USING (firebase_uid = public.firebase_uid() OR public.is_admin())
  WITH CHECK (firebase_uid = public.firebase_uid() OR public.is_admin());

-- PROJECTS
CREATE POLICY projects_select ON public.projects
  FOR SELECT USING (public.can_access_project(id));

CREATE POLICY projects_insert ON public.projects
  FOR INSERT WITH CHECK (public.can_access_builder(builder_id));

CREATE POLICY projects_update ON public.projects
  FOR UPDATE USING (public.can_access_project(id));

CREATE POLICY projects_delete ON public.projects
  FOR DELETE USING (public.can_access_builder(builder_id));

-- PROJECT MEMBERS
CREATE POLICY project_members_select ON public.project_members
  FOR SELECT USING (public.can_access_builder(builder_id));

CREATE POLICY project_members_manage ON public.project_members
  FOR ALL USING (public.can_access_builder(builder_id))
  WITH CHECK (public.can_access_builder(builder_id));

-- MATERIALS CATALOG (Read by authenticated users; Write by Admin only)
CREATE POLICY materials_select_authenticated ON public.materials
  FOR SELECT USING (public.firebase_uid() IS NOT NULL);

CREATE POLICY materials_admin_write ON public.materials
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PRODUCT REQUIREMENTS
CREATE POLICY requirements_select ON public.product_requirements
  FOR SELECT USING (public.can_access_project(project_id));

CREATE POLICY requirements_insert ON public.product_requirements
  FOR INSERT WITH CHECK (
    public.can_access_project(project_id)
    AND created_by_uid = public.firebase_uid()
  );

CREATE POLICY requirements_update ON public.product_requirements
  FOR UPDATE USING (public.can_access_project(project_id));

CREATE POLICY requirements_delete ON public.product_requirements
  FOR DELETE USING (public.can_access_project(project_id));

-- QUOTATIONS & QUOTATION ITEMS
CREATE POLICY quotations_select ON public.quotations
  FOR SELECT USING (public.can_access_project(project_id));

CREATE POLICY quotations_insert ON public.quotations
  FOR INSERT WITH CHECK (
    public.can_access_project(project_id)
    AND created_by_uid = public.firebase_uid()
  );

CREATE POLICY quotations_update ON public.quotations
  FOR UPDATE USING (public.can_access_project(project_id));

CREATE POLICY quotations_delete ON public.quotations
  FOR DELETE USING (public.can_access_builder(builder_id));

CREATE POLICY quotation_items_access ON public.quotation_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.quotations q
      WHERE q.id = quotation_id AND public.can_access_project(q.project_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.quotations q
      WHERE q.id = quotation_id AND public.can_access_project(q.project_id)
    )
  );

-- ORDERS & ORDER ITEMS
CREATE POLICY orders_select ON public.orders
  FOR SELECT USING (public.can_access_project(project_id));

CREATE POLICY orders_insert ON public.orders
  FOR INSERT WITH CHECK (
    public.can_access_project(project_id)
    AND created_by_uid = public.firebase_uid()
  );

CREATE POLICY orders_update ON public.orders
  FOR UPDATE USING (public.can_access_project(project_id));

CREATE POLICY order_items_access ON public.order_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND public.can_access_project(o.project_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND public.can_access_project(o.project_id)
    )
  );

-- EXPENSES
CREATE POLICY expenses_select ON public.expenses
  FOR SELECT USING (public.can_access_project(project_id));

CREATE POLICY expenses_insert ON public.expenses
  FOR INSERT WITH CHECK (
    public.can_access_project(project_id)
    AND created_by_uid = public.firebase_uid()
  );

CREATE POLICY expenses_update ON public.expenses
  FOR UPDATE USING (public.can_access_project(project_id));

CREATE POLICY expenses_delete ON public.expenses
  FOR DELETE USING (public.can_access_project(project_id));

-- TASKS
CREATE POLICY tasks_select ON public.tasks
  FOR SELECT USING (public.can_access_project(project_id));

-- INVOICES
CREATE POLICY invoices_select ON public.invoices
  FOR SELECT USING (public.can_access_builder(builder_id));

CREATE POLICY invoices_admin_write ON public.invoices
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- REPORTS
CREATE POLICY reports_select ON public.reports
  FOR SELECT USING (public.can_access_builder(builder_id));

CREATE POLICY reports_insert ON public.reports
  FOR INSERT WITH CHECK (
    public.can_access_builder(builder_id)
    AND created_by_uid = public.firebase_uid()
  );
