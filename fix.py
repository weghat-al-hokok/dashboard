import os
import glob

files = glob.glob('c:/Users/shahd/Downloads/New folder/dashboard-main/pages/*.html')
for f in files:
    with open(f, 'r', encoding='utf-8') as file:
        content = file.read()
    
    # Replace literal backtick-n with proper newline
    content = content.replace('`n<button', '\n<button')
    
    with open(f, 'w', encoding='utf-8') as file:
        file.write(content)
