import os

groups = {}
total = 0
skip = {'.shots', 'node_modules', '.git', 'tools'}

for root, dirs, files in os.walk('.'):
    dirs[:] = [d for d in dirs if d not in skip]
    for f in files:
        p = os.path.join(root, f)
        s = os.path.getsize(p)
        ext = os.path.splitext(f)[1].lower() or '(none)'
        groups.setdefault(ext, [0, 0])
        groups[ext][0] += 1
        groups[ext][1] += s
        total += s

for ext, (n, s) in sorted(groups.items(), key=lambda x: -x[1][1]):
    print('{:<10} {:>3} files {:>9.1f} KB'.format(ext, n, s / 1024))

print('-' * 36)
print('{:<10} {:>3} files {:>9.1f} KB'.format('TOTAL', sum(g[0] for g in groups.values()), total / 1024))

imgs = [f for f in os.listdir('.') if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'))]
print('images in root:', imgs or 'none')
