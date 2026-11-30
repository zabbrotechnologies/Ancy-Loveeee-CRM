import re

with open('src/views/BillingView.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Pattern: the flex-wrap div containing all 3 buttons, up to its closing </div>
pattern = r'<div className="flex flex-wrap items-center gap-2\.5">.*?</div>(?=\s*\n\s*</div>)'
match = re.search(pattern, content, re.DOTALL)
if not match:
    print('NO MATCH FOUND')
    exit(1)

print(f'Match at {match.start()}-{match.end()}, len={match.end()-match.start()}')

replacement = '''<div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
                <div className="flex gap-2 sm:contents">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="glass-inner inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium text-[#0F0F11] hover:bg-white sm:flex-none sm:py-2"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf()}
                    className="glass-inner inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium text-[#0F0F11] hover:bg-white sm:flex-none sm:py-2"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download PDF</span>
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F0643C] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 sm:w-auto sm:py-2.5 sm:text-xs"
                >
                  <Send className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span>{submitting ? 'Generating...' : 'Save Bill & Send WhatsApp Receipt'}</span>
                </button>
              </div>'''

new_content = content[:match.start()] + replacement + content[match.end():]

with open('src/views/BillingView.tsx', 'w', encoding='utf-8') as f:
    f.write(new_content)

print('BillingView.tsx updated OK')
