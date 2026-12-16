-- ============================================================================
-- BuildMore Builder Management Portal — SQL Reporting & Analytics Functions
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_builder_dashboard_metrics(p_builder_id UUID)
RETURNS TABLE (
  total_projects BIGINT,
  active_projects BIGINT,
  completed_projects BIGINT,
  pending_projects BIGINT,
  total_requirements BIGINT,
  total_orders BIGINT,
  pending_quotations BIGINT,
  total_expenditure NUMERIC
)
LANGUAGE SQL
STABLE
SECURITY INVOKER
AS $$
  SELECT
    (SELECT COUNT(*) FROM public.projects WHERE builder_id = p_builder_id AND status <> 'archived'),
    (SELECT COUNT(*) FROM public.projects WHERE builder_id = p_builder_id AND status = 'active'),
    (SELECT COUNT(*) FROM public.projects WHERE builder_id = p_builder_id AND status = 'completed'),
    (SELECT COUNT(*) FROM public.projects WHERE builder_id = p_builder_id AND status IN ('planning', 'on_hold')),
    (SELECT COUNT(*) FROM public.product_requirements WHERE builder_id = p_builder_id),
    (SELECT COUNT(*) FROM public.orders WHERE builder_id = p_builder_id AND status <> 'cancelled'),
    (SELECT COUNT(*) FROM public.quotations WHERE builder_id = p_builder_id AND status IN ('draft', 'submitted', 'priced_by_admin')),
    (SELECT COALESCE(SUM(amount), 0) FROM public.expenses WHERE builder_id = p_builder_id);
$$;

CREATE OR REPLACE FUNCTION public.get_monthly_spend_breakdown(p_builder_id UUID)
RETURNS TABLE (
  month TEXT,
  material NUMERIC,
  labour NUMERIC,
  transport NUMERIC,
  other NUMERIC
)
LANGUAGE SQL
STABLE
SECURITY INVOKER
AS $$
  SELECT
    TO_CHAR(DATE_TRUNC('month', expense_date), 'Mon YYYY') AS month,
    COALESCE(SUM(amount) FILTER (WHERE category = 'material'), 0) AS material,
    COALESCE(SUM(amount) FILTER (WHERE category = 'labour'), 0) AS labour,
    COALESCE(SUM(amount) FILTER (WHERE category = 'transportation'), 0) AS transport,
    COALESCE(SUM(amount) FILTER (WHERE category = 'additional'), 0) AS other
  FROM public.expenses
  WHERE builder_id = p_builder_id
    AND expense_date >= CURRENT_DATE - INTERVAL '6 months'
  GROUP BY DATE_TRUNC('month', expense_date)
  ORDER BY DATE_TRUNC('month', expense_date) ASC;
$$;

CREATE OR REPLACE FUNCTION public.get_project_budget_vs_actual(p_builder_id UUID)
RETURNS TABLE (
  project_id UUID,
  project_name TEXT,
  budget_amount NUMERIC,
  actual_spent NUMERIC,
  utilization_percent NUMERIC
)
LANGUAGE SQL
STABLE
SECURITY INVOKER
AS $$
  SELECT
    p.id AS project_id,
    p.name AS project_name,
    p.budget_amount,
    COALESCE(SUM(e.amount), 0) AS actual_spent,
    CASE
      WHEN p.budget_amount > 0 THEN ROUND((COALESCE(SUM(e.amount), 0) / p.budget_amount) * 100, 1)
      ELSE 0
    END AS utilization_percent
  FROM public.projects p
  LEFT JOIN public.expenses e ON e.project_id = p.id
  WHERE p.builder_id = p_builder_id AND p.status <> 'archived'
  GROUP BY p.id, p.name, p.budget_amount
  ORDER BY p.created_at DESC;
$$;
