#!/usr/bin/env python3
"""
aigate_probe.py — aigate 半白盒探测自动化脚本
输入别名列表，输出指纹矩阵 + 延迟曲线 + quota对账三张表

用法: python3 aigate_probe.py
依赖: 无（纯标准库）
"""

import http.client, ssl, json, time, sys

# ===== 配置 =====
HOST = 'aigate.catl.com'
API_KEY = ""
if not API_KEY:
    raise RuntimeError("Credential removed from public copy.")
MODELS = ['DeepSeek-V4-Flash', 'DeepSeek-V4-Pro', 'GLM-5.3-Flash', 'GLM-5.3', 'Qwen3.8-27B']
ALIASES = ['Kimi-K2.5', 'Kimi-K2.6', 'MiniMax-M2.5', 'MiniMax-M2.7', 'GLM-5.1', 'GLM-5.2',
           'Kimi-K2.5-nonthinking', 'DeepSeek-V4.1-Flash', 'auto']

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def chat(model, messages, max_tokens=100, timeout=60, extra=None):
    conn = http.client.HTTPSConnection(HOST, context=ctx, timeout=timeout)
    headers = {'Authorization': f'Bearer {API_KEY}', 'Content-Type': 'application/json'}
    body = {'model': model, 'messages': messages, 'max_tokens': max_tokens, 'stream': False}
    if extra: body.update(extra)
    conn.request('POST', '/v1/chat/completions', body=json.dumps(body).encode('utf-8'), headers=headers)
    resp = conn.getresponse()
    raw = resp.read().decode('utf-8', 'ignore')
    conn.close()
    try: return resp.status, json.loads(raw)
    except: return resp.status, raw

def get_usage():
    conn = http.client.HTTPSConnection(HOST, context=ctx, timeout=10)
    conn.request('GET', '/dashboard/billing/usage', headers={'Authorization': f'Bearer {API_KEY}'})
    resp = conn.getresponse()
    data = json.loads(resp.read().decode('utf-8'))
    conn.close()
    return data.get('total_usage', 0)

def table1_fingerprint_matrix():
    """表1: 五真身指纹矩阵"""
    print("\n" + "=" * 80)
    print("表1: 五真身指纹矩阵")
    print("=" * 80)
    print(f"{'别名':<22} {'model返回':<30} {'指纹':<40} {'prompt_tok':<10}")
    print("-" * 80)
    for m in MODELS:
        s, d = chat(m, [{"role": "user", "content": "1+1=?"}], max_tokens=5)
        if isinstance(d, dict) and s == 200:
            fp = d.get('system_fingerprint', 'none')
            mr = d.get('model', '?')
            pt = d.get('usage', {}).get('prompt_tokens', '?')
            print(f"{m:<22} {mr:<30} {fp:<40} {pt}")
        else:
            print(f"{m:<22} {'ERROR':<30} {'':<40} {s}")

def table1b_alias_mapping():
    """表1b: 别名→真身映射"""
    print("\n" + "=" * 80)
    print("表1b: 别名→真身映射")
    print("=" * 80)
    print(f"{'别名':<25} → {'真身':<30}")
    print("-" * 55)
    for a in ALIASES:
        s, d = chat(a, [{"role": "user", "content": "hi"}], max_tokens=3)
        if isinstance(d, dict) and s == 200:
            print(f"{a:<25} → {d.get('model', '?'):<30}")
        else:
            print(f"{a:<25} → {'ERROR('+str(s)+')':<30}")

def table2_latency_curve():
    """表2: max_tokens阶梯延迟曲线"""
    print("\n" + "=" * 80)
    print("表2: 输出延迟曲线 (DeepSeek-V4-Flash)")
    print("=" * 80)
    print(f"{'max_tokens':<12} {'状态':<6} {'耗时':<8} {'completion':<12} {'finish':<10}")
    print("-" * 80)
    msg = [{"role": "user", "content": "请重复输出字母AB，连续输出不要停"}]
    for mt in [100, 500, 1000, 2000, 4000, 8000, 16000, 32000]:
        start = time.time()
        s, d = chat('DeepSeek-V4-Flash', msg, max_tokens=mt, timeout=120)
        elapsed = time.time() - start
        if isinstance(d, dict) and s == 200:
            u = d.get('usage', {})
            fr = d.get('choices', [{}])[0].get('finish_reason', '?')
            print(f"{mt:<12} {s:<6} {elapsed:<8.1f} {u.get('completion_tokens','?'):<12} {fr:<10}")
        else:
            print(f"{mt:<12} {s:<6} {'ERR':<8} {'':<12} {'':<10}")

def table2b_input_window():
    """表2b: 输入窗口测试"""
    print("\n" + "=" * 80)
    print("表2b: 输入窗口 (DeepSeek-V4-Flash)")
    print("=" * 80)
    print(f"{'目标tokens':<12} {'prompt_tokens':<14} {'耗时':<8} {'状态':<6}")
    print("-" * 50)
    for target in [1000, 4000, 8000, 16000, 32000, 64000, 128000]:
        repeat = max(1, target // 10)
        text = "CATL是全球领先的新能源创新科技公司。" * repeat
        msg = [{"role": "user", "content": text + "\n回复OK"}]
        start = time.time()
        s, d = chat('DeepSeek-V4-Flash', msg, max_tokens=5, timeout=30)
        elapsed = time.time() - start
        if isinstance(d, dict) and s == 200:
            pt = d.get('usage', {}).get('prompt_tokens', '?')
            print(f"{target:<12} {pt:<14} {elapsed:<8.1f} {s:<6}")
        else:
            print(f"{target:<12} {'ERR':<14} {elapsed:<8.1f} {s:<6}")

def table3_quota_audit():
    """表3: quota对账"""
    print("\n" + "=" * 80)
    print("表3: quota对账 (GLM-5.3-Flash vs DeepSeek-V4-Flash)")
    print("=" * 80)
    print(f"{'模型':<20} {'prompt':<8} {'comp':<8} {'reasoning':<10} {'quota差':<12} {'单token成本':<12}")
    print("-" * 80)
    msg = [{"role": "user", "content": "请详细解释量子计算的基本原理"}]
    for m in ['GLM-5.3-Flash', 'DeepSeek-V4-Flash']:
        before = get_usage()
        s, d = chat(m, msg, max_tokens=2000, timeout=120)
        after = get_usage()
        if isinstance(d, dict) and s == 200:
            u = d.get('usage', {})
            quota = after - before
            total = u.get('total_tokens', 1)
            cost = quota / total if total else 0
            print(f"{m:<20} {u.get('prompt_tokens','?'):<8} {u.get('completion_tokens','?'):<8} {u.get('reasoning_tokens','N/A'):<10} {quota:<12.4f} {cost:<12.6f}")

def test_prefix_cache():
    """Prefix Cache测试"""
    print("\n" + "=" * 80)
    print("Prefix Cache (32K前缀×3次)")
    print("=" * 80)
    prefix = "CATL宁德时代是全球领先的新能源创新科技公司，专注于锂电池研发。" * 1000
    msg = [{"role": "system", "content": prefix}, {"role": "user", "content": "OK"}]
    for i in range(3):
        start = time.time()
        s, d = chat('DeepSeek-V4-Flash', msg, max_tokens=5, timeout=60)
        elapsed = time.time() - start
        if isinstance(d, dict) and s == 200:
            print(f"  第{i+1}次: {elapsed:.3f}s | prompt={d.get('usage',{}).get('prompt_tokens','?')}")

def test_cache_billing():
    """缓存折扣计费"""
    print("\n" + "=" * 80)
    print("缓存折扣计费 (同32K前缀×2次)")
    print("=" * 80)
    prefix = "CATL宁德时代是全球领先的新能源创新科技公司，专注于锂电池研发。" * 1000
    msg = [{"role": "system", "content": prefix}, {"role": "user", "content": "OK"}]
    for label in ["冷(第1次)", "热(第2次)"]:
        before = get_usage()
        s, d = chat('DeepSeek-V4-Flash', msg, max_tokens=5, timeout=60)
        after = get_usage()
        print(f"  {label}: quota={after-before:.6f}")

if __name__ == '__main__':
    print("aigate 半白盒探测报告")
    print(f"时间: {time.strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"目标: {HOST}")

    table1_fingerprint_matrix()
    table1b_alias_mapping()
    table2_latency_curve()
    table2b_input_window()
    table3_quota_audit()
    test_prefix_cache()
    test_cache_billing()

    print("\n" + "=" * 80)
    print("探测完成")
