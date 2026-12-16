-- ============================================================================
-- Reference Catalog Seed (BuildMore Categories & Trade Materials)
-- Safe to run repeatedly (ON CONFLICT DO NOTHING)
-- ============================================================================

INSERT INTO public.materials (
  firestore_id, sku, slug, name, brand, category, subcategory, unit, unit_price, trade_price, gst_rate, moq, specs, in_stock, is_active
) VALUES
  ('seed-cement-01', 'BM-CEM-UT53', 'ultratech-cement-opc-53', 'UltraTech OPC 53 Grade Cement (50 kg Bag)', 'UltraTech', 'Cement', 'cement', 'bag', 410.00, 382.00, 28, 20, '{"weight":"50 kg","grade":"OPC 53","origin":"Bengaluru Hub"}'::jsonb, true, true),
  ('seed-cement-02', 'BM-CEM-ACCPPC', 'adani-acc-ppc-cement', 'ACC Suraksha Power PPC Cement (50 kg Bag)', 'Adani ACC', 'Cement', 'cement', 'bag', 395.00, 368.00, 28, 20, '{"weight":"50 kg","grade":"PPC"}'::jsonb, true, true),
  ('seed-steel-01', 'BM-STL-JSW12', 'jsw-neosteel-fe550d-12mm', 'JSW Neosteel Fe 550D TMT Bar 12mm (12m)', 'JSW', 'Steel', 'tmt-bars', 'piece', 690.00, 645.00, 18, 25, '{"diameter":"12 mm","grade":"Fe 550D","length":"12 m"}'::jsonb, true, true),
  ('seed-tiles-01', 'BM-TIL-6001200', 'moroccan-vitrified-600x1200', 'BuildMore Endless Glossy Vitrified Tile 600x1200mm', 'Moroccan', 'Tiles', '2-4-600mm-1200mm', 'box', 1350.00, 1180.00, 18, 10, '{"size":"600x1200 mm","coverage":"15.5 sq.ft/box","tilesPerBox":"2"}'::jsonb, true, true),
  ('seed-sanitary-01', 'BM-SAN-WC01', 'ruhe-rimless-western-commode', 'Ruhe Rimless One-Piece Western Commode', 'Ruhe', 'Sanitaryware', 'western-commode', 'piece', 9800.00, 8450.00, 18, 2, '{"trap":"S-Trap 220mm","flush":"Dual Flush"}'::jsonb, true, true),
  ('seed-bath-01', 'BM-BAT-DIV01', 'ruhe-thermostatic-diverter', 'Ruhe Brass Concealed Shower Diverter Set', 'Ruhe', 'Bathroom Fittings', 'diverters', 'piece', 4200.00, 3550.00, 18, 2, '{"material":"Solid Brass","finish":"Chrome"}'::jsonb, true, true),
  ('seed-kitchen-01', 'BM-KIT-SNK01', 'ruhe-smart-kitchen-sink-faucet', 'Ruhe SS 304 Smart Kitchen Sink with Pull-Out Faucet', 'Ruhe', 'Kitchen Products', 'smart-kitchen-sink-and-faucet', 'piece', 11400.00, 9650.00, 18, 1, '{"grade":"SS 304","size":"24x18 inch"}'::jsonb, true, true),
  ('seed-elec-01', 'BM-ELC-POL15', 'polycab-frls-wire-1-5sqmm', 'Polycab Green Wire FRLS 1.5 sq.mm (90m Coil)', 'Polycab', 'Electrical Products', 'lights & Wires', 'coil', 1850.00, 1620.00, 18, 5, '{"gauge":"1.5 sq.mm","length":"90 m","insulation":"FRLS"}'::jsonb, true, true),
  ('seed-plumb-01', 'BM-PLB-ASH1', 'ashirvad-cpvc-pipe-1inch', 'Ashirvad FlowGuard CPVC Pipe 1 Inch SDR-11 (3m)', 'Ashirvad', 'Plumbing Products', 'cpvc-pipes-overhead-tanks', 'piece', 490.00, 425.00, 18, 10, '{"diameter":"25 mm (1 in)","class":"SDR-11","length":"3 m"}'::jsonb, true, true),
  ('seed-paint-01', 'BM-PNT-AP20L', 'asian-paints-tractor-emulsion-20l', 'Asian Paints Tractor Emulsion Interior 20L Bucket', 'Asian Paints', 'Paints', 'paints', 'bucket', 3450.00, 3050.00, 18, 2, '{"volume":"20 L","finish":"Smooth Matt","coverage":"130 sq.ft/L"}'::jsonb, true, true),
  ('seed-door-01', 'BM-DOR-CP30', 'centuryply-flush-door-30mm', 'CenturyPly Sainik Boiling Waterproof Flush Door (30mm)', 'CenturyPly', 'Doors', 'flush-doors', 'piece', 4800.00, 4200.00, 18, 4, '{"thickness":"30 mm","grade":"BWP"}'::jsonb, true, true),
  ('seed-win-01', 'BM-WIN-UPVC44', 'khidki-upvc-sliding-window-4x4', 'Khidki uPVC 2-Track Sliding Window Frame (4x4 ft)', 'Khidki', 'Windows', 'upvc-windows', 'piece', 6400.00, 5600.00, 18, 2, '{"dimensions":"4x4 ft","glass":"5mm Toughened"}'::jsonb, true, true),
  ('seed-other-01', 'BM-OTH-AAC600', 'magicrete-aac-block-600x200x150', 'Magicrete AAC Autoclaved Block 600x200x150mm', 'Magicrete', 'Other Construction Materials', 'aac-blocks', 'piece', 74.00, 66.00, 18, 100, '{"size":"600x200x150 mm","density":"550-650 kg/m3"}'::jsonb, true, true)
ON CONFLICT (firestore_id) DO NOTHING;
