import sys

data = sys.stdin.read()
lines = [line for line in data.splitlines(True) if 'Co-authored-by: Copilot' not in line]
sys.stdout.write(''.join(lines))
