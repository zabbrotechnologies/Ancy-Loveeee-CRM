import re

with open('src/views/BillingView.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# ── 1. Add othersName / othersPrice state after selectedDollId ───────────────
old_state = "  const [selectedDollId, setSelectedDollId] = useState<number>(dolls[0]?.id || 0);\n  const [qtyInput, setQtyInput] = useState('1');"
new_state = """  const [selectedDollId, setSelectedDollId] = useState<number>(dolls[0]?.id || 0);
  const [othersName, setOthersName] = useState('');
  const [othersPrice, setOthersPrice] = useState('');
  const [qtyInput, setQtyInput] = useState('1');"""

if old_state in content:
    content = content.replace(old_state, new_state)
    print("1. State vars added OK")
else:
    print("1. WARNING: state target not found")

# ── 2. Update handleAddDoll to handle Others (doll_id = -1) ─────────────────
old_handle = """  const handleAddDoll = () => {
    const doll = dolls.find((d) => d.id === Number(selectedDollId));
    const q = Math.max(1, Number(qtyInput || 1));
    if (!doll) return;

    setCart((prev) => {
      const existing = prev.find((i) => i.doll_id === doll.id);
      if (existing) {
        return prev.map((i) =>
          i.doll_id === doll.id
            ? { ...i, qty: i.qty + q, line_total: (i.qty + q) * i.unit_price }
            : i
        );
      }
      return [
        ...prev,
        {
          doll_id: doll.id,
          sku: doll.sku,
          name: doll.name,
          qty: q,
          unit_price: doll.price,
          line_total: q * doll.price,
        },
      ];"""

new_handle = """  const handleAddDoll = () => {
    const q = Math.max(1, Number(qtyInput || 1));

    // Others: custom free-text doll
    if (Number(selectedDollId) === -1) {
      const name = othersName.trim();
      const price = parseFloat(othersPrice);
      if (!name || isNaN(price) || price <= 0) return;
      const customId = -(Date.now()); // unique negative id
      setCart((prev) => [
        ...prev,
        {
          doll_id: customId,
          sku: 'CUSTOM',
          name,
          qty: q,
          unit_price: price,
          line_total: q * price,
        },
      ]);
      setOthersName('');
      setOthersPrice('');
      setQtyInput('1');
      return;
    }

    const doll = dolls.find((d) => d.id === Number(selectedDollId));
    if (!doll) return;

    setCart((prev) => {
      const existing = prev.find((i) => i.doll_id === doll.id);
      if (existing) {
        return prev.map((i) =>
          i.doll_id === doll.id
            ? { ...i, qty: i.qty + q, line_total: (i.qty + q) * i.unit_price }
            : i
        );
      }
      return [
        ...prev,
        {
          doll_id: doll.id,
          sku: doll.sku,
          name: doll.name,
          qty: q,
          unit_price: doll.price,
          line_total: q * doll.price,
        },
      ];"""

if old_handle in content:
    content = content.replace(old_handle, new_handle)
    print("2. handleAddDoll updated OK")
else:
    print("2. WARNING: handleAddDoll target not found")

# ── 3. Update the select JSX: add "Others" option + show custom inputs ────────
old_section_b = '''            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                  Select Doll from Catalog
                </label>
                <select
                  value={selectedDollId}
                  onChange={(e) => setSelectedDollId(Number(e.target.value))}
                  className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                >
                  {dolls.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} \u2014 \u20b9{d.price.toLocaleString('en-IN')} ({d.stock_qty} in stock)
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-24">
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Qty</label>
                <input
                  type="number"
                  min="1"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleAddDoll}
                className="glass-inner inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-[#0F0F11] hover:bg-white"
              >
                <Plus className="h-4 w-4" />
                <span>Add Doll</span>
              </button>
            </div>'''

new_section_b = '''            {/* Doll selector row */}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                  Select Doll from Catalog
                </label>
                <select
                  value={selectedDollId}
                  onChange={(e) => setSelectedDollId(Number(e.target.value))}
                  className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                >
                  {dolls.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} \u2014 \u20b9{d.price.toLocaleString('en-IN')} ({d.stock_qty} in stock)
                    </option>
                  ))}
                  <option value={-1}>Others (type custom doll)</option>
                </select>
              </div>
              <div className="w-24">
                <label className="mb-1.5 block text-xs font-medium text-[#55555C]">Qty</label>
                <input
                  type="number"
                  min="1"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleAddDoll}
                className="glass-inner inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-[#0F0F11] hover:bg-white"
              >
                <Plus className="h-4 w-4" />
                <span>Add Doll</span>
              </button>
            </div>

            {/* Others: custom doll inputs — shown only when Others is selected */}
            {Number(selectedDollId) === -1 && (
              <div className="mt-3 flex flex-col gap-3 rounded-[18px] border border-[#F0643C]/20 bg-[#F0643C]/5 p-4 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                    Custom Doll Name <span className="text-[#F0643C]">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Handmade Cloth Doll"
                    value={othersName}
                    onChange={(e) => setOthersName(e.target.value)}
                    className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                  />
                </div>
                <div className="w-36">
                  <label className="mb-1.5 block text-xs font-medium text-[#55555C]">
                    Unit Price (₹) <span className="text-[#F0643C]">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="0"
                    value={othersPrice}
                    onChange={(e) => setOthersPrice(e.target.value)}
                    className="glass-input w-full rounded-full px-4 py-2 text-sm outline-none"
                  />
                </div>
              </div>
            )}'''

if old_section_b in content:
    content = content.replace(old_section_b, new_section_b)
    print("3. Section B JSX updated OK")
else:
    # Try with HTML-decoded entities
    old_section_b2 = old_section_b.replace('\\u2014', '\u2014').replace('\\u20b9', '\u20b9')
    if old_section_b2 in content:
        content = content.replace(old_section_b2, new_section_b.replace('\\u2014', '\u2014').replace('\\u20b9', '\u20b9'))
        print("3. Section B JSX updated OK (decoded)")
    else:
        print("3. WARNING: Section B JSX target not found - dumping nearby content")
        idx = content.find('Select Doll from Catalog')
        print(repr(content[idx-50:idx+500]))

with open('src/views/BillingView.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Done.")
