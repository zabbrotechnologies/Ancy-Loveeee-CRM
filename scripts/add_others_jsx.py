import re

with open('src/views/BillingView.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# 3b. Add the custom inputs panel after the closing </div> of the selector row
pattern2 = r'(<button\s[^>]*onClick=\{handleAddDoll\}[\s\S]*?</button>\s*\n\s*</div>)'

custom_panel = """
            {/* Others: custom doll inputs */}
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
                    Unit Price (\u20b9) <span className="text-[#F0643C]">*</span>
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
            )}"""

def add_panel(m):
    return m.group(1) + custom_panel

new_content2, n2 = re.subn(pattern2, add_panel, content, count=1)
if n2:
    print(f"3b. Added custom inputs panel ({n2} replacement)")
    content = new_content2
else:
    print("3b. WARNING: could not add custom inputs panel - dumping")
    idx = content.find('handleAddDoll')
    print(repr(content[idx:idx+300]))

with open('src/views/BillingView.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Done.")
