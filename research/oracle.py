"""Independent arithmetic cross-check. This program does not check signatures."""
import json
from pathlib import Path
from fractions import Fraction
from math import ceil

base = Path(__file__).resolve().parents[1] / 'examples'


def check(got, expected):
    if got != expected:
        raise ValueError(f'expected {expected}, got {got}')


def simulate(prices, choice, close, units, bps):
    position = {'short': -units, 'long': units}.get(choice, 0)
    if not position:
        return 0
    cash = 0
    for quote, delta in [('open', position), (close, -position)]:
        cost = delta * prices[quote]['ask' if delta > 0 else 'bid']
        cash -= cost + ceil(Fraction(abs(cost) * bps, 10000))
    cash -= position * prices['fundA']
    if close == 'end':
        cash -= position * prices['fundB']
    return cash


def main():
    report = json.loads((base / 'report.json').read_text())
    epoch = json.loads((base / 'epoch.json').read_text())
    rows, plan = epoch['rows'], epoch['plan']
    check(len(report['slots']), plan['count'])
    totals = dict.fromkeys(report['net'], 0)
    peak = trough = 0
    for i, tape in enumerate(epoch['tape']):
        action, review = [r['action'] for r in rows[2*i:2*i+2]]
        row = report['slots'][i]
        check((row['i'], row['entry'], row['review']), (i, action, review))

        def run(choice, close='end'):
            return simulate(tape, choice, close, plan['units'], plan['feeBps'])

        a, h = run(action, 'mid' if review == 'exit' else 'end'), run(action)
        l, s = run('long'), run('short')
        d = s - l if action == 'short' else 0
        v = -l if action in ('pass', 'timeout') else 0
        for key, value in dict(agent=a, hold=h, alwaysLong=l, alwaysShort=s,
                               management=a-h, direction=d, participation=v).items():
            check(row[key], str(value))
            totals[key] += value
        peak = max(peak, totals['agent'])
        trough = max(trough, peak - totals['agent'])
    check({k: str(v) for k, v in totals.items()}, report['net'])
    check(str(trough), report['slotBoundaryDrawdown'])
    print('Independent cash-flow replay agrees on all slots, totals and boundary drawdown.')


if __name__ == '__main__':
    main()
