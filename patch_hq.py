import os
import re

file_path = "/Users/nazov1907/Desktop/MacroMogul/src/ui/components/HQDashboard.tsx"

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Pattern for the entire details block to be replaced
# Matches: ceo-details div, h2 ceo-name, div ceo-title, div ceo-badge, and the button
pattern = r'(<div\s+className="ceo-details">)\s*(<h2\s+className="ceo-name">\{world\.playerProfile\?\.name\s*\|\|\s*"Sarah\s+Janssen"\}</h2>)\s*(<div\s+className="ceo-title">Chief\s+Executive\s+Officer</div>)\s*(<div\s+className="ceo-badge">COMMANDER\s+IN\s+CHIEF</div>)\s*(<button\s+className="btn-cv-view"\s+onClick=\{.*?\}>)OPEN\s+FULL\s+DOSSIER(</button>)\s*(</div>)'

replacement = r'''<div className="ceo-details">
                        <h2 className="ceo-name">{world.playerProfile?.name || "Sarah Janssen"}</h2>
                        <div className="ceo-title">Chief Executive Officer</div>
                        <button className="btn-cv-view" onClick={() => setSelectedExec({
                          ...ROLES[0],
                          title: world.playerProfile?.name || ROLES[0].title
                       })}>VIEW PROFILE</button>
                     </div>'''

content = re.sub(pattern, replacement, content, flags=re.MULTILINE | re.DOTALL)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Patch applied successfully.")
