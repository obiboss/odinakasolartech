-- Permit visitor submissions without an order. Moderation stays admin-only.
BEGIN;

DROP POLICY IF EXISTS customer_insert_reviews ON public.reviews;

CREATE POLICY customer_insert_reviews
ON public.reviews
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'pending'
  AND featured = false
  AND order_id IS NULL
  AND (customer_id IS NULL OR customer_id = (SELECT auth.uid()))
  AND rating BETWEEN 1 AND 5
  AND length(btrim(content)) > 0
  AND (
    product_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = reviews.product_id AND p.active = true
    )
  )
);

-- Existing approved-only SELECT and admin ALL policies are unchanged.
COMMIT;
