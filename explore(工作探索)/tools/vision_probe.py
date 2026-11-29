#!/usr/bin/env python3
"""
vision_probe.py — vision-ai 编排层探测自动化脚本
输出端点三态表 + 专家对比矩阵 + 检索行为表

用法: python3 vision_probe.py
依赖: 无（纯标准库）
"""

import http.client, ssl, json, time

# ===== 配置 =====
HOST = 'vision-aiapi.catl.com'
AUTH = 'bearer 1b8ee728-8a6c-41b2-9142-f38bc1705021_3'

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def api(method, path, body=None, timeout=15):
    conn = http.client.HTTPSConnection(HOST, context=ctx, timeout=timeout)
    headers = {'Authorization': AUTH, 'Content-Type': 'application/json'}
    data = json.dumps(body) if body else None
    conn.request(method, path, body=data.encode('utf-8') if data else None, headers=headers)
    resp = conn.getresponse()
    raw = resp.read().decode('utf-8', 'ignore')
    conn.close()
    try: return resp.status, json.loads(raw)
    except: return resp.status, raw[:300]

def parse_sse(raw):
    events = []
    for line in raw.split('\n'):
        line = line.strip()
        if line.startswith('data:'):
            try: events.append(json.loads(line[5:].strip()))
            except: pass
    return events

def create_session():
    s, d = api('POST', '/vision-ai-platform/cluster-proxy/api/v1/session')
    if isinstance(d, dict):
        return d.get('id') or d.get('session_id')
    return None

def send_message(session_id, content):
    s, raw = api('POST', f'/vision-ai-platform/cluster-proxy/api/v1/session/{session_id}/message',
                 body={'agent_enabled': True, 'agent_id': 'builtin-smart-reasoning', 'content': content}, timeout=120)
    return parse_sse(raw)

def table1_endpoint_status():
    """表1: 端点三态表"""
    print("\n" + "=" * 80)
    print("表1: 管理面端点三态表")
    print("=" * 80)
    endpoints = [
        ('GET', '/vision-ai-platform/v1/gptAppCategory'),
        ('GET', '/vision-ai-platform/v1/gptAppCategory/selectMy'),
        ('GET', '/vision-ai-platform/v1/gptAppInfo'),
        ('GET', '/vision-ai-platform/v1/gptAppInfo/selectPage?pageNum=1&pageSize=10'),
        ('GET', '/vision-ai-platform/v1/gptBackConfig/queryByTypes/0'),
        ('GET', '/vision-ai-platform/v1/gptBackConfig/queryByTypes/1'),
        ('GET', '/vision-ai-platform/v1/gptBackConfig/queryByTypes/2'),
        ('GET', '/vision-ai-platform/v1/gptBackConfig/queryByTypes/3'),
        ('GET', '/vision-ai-platform/v1/appApplicationsClient/selectPermissionAppInfoList'),
        ('GET', '/vision-ai-platform/v1/appApplicationsClient/history/page?pageNum=1&pageSize=5'),
        ('GET', '/vision-ai-platform/v1/appApplicationsHis/selectLatestAppApplicationsHis'),
        ('GET', '/vision-ai-platform/v1/fileManagement/user/page'),
        ('GET', '/vision-ai-platform/v1/gptBackConfig/selectPage'),
        ('GET', '/vision-ai-platform/v1/gptModelConfig/selectPage'),
        ('GET', '/vision-ai-platform/v1/gptHomeConfig/queryHomeConfigList'),
        ('GET', '/vision-ai-platform/v1/appApplications/findList'),
        ('GET', '/vision-ai-platform/v1/fileManagement/pageList'),
        ('POST', '/vision-ai-platform/v1/gptBackConfig/save'),
        ('POST', '/vision-ai-platform/v1/gptModelConfig/save'),
        ('DELETE', '/vision-ai-platform/v1/gptBackConfig/delete/1'),
    ]
    print(f"{'方法':<8} {'路径':<65} {'状态':<6} {'类型':<10}")
    print("-" * 80)
    for method, path in endpoints:
        s, d = api(method, path, body={})
        if s == 200: stype = "✅可读"
        elif s == 403: stype = "🚫无权限"
        elif s == 404: stype = "❌不存在"
        else: stype = f"?{s}"
        print(f"{method:<8} {path:<65} {s:<6} {stype:<10}")

def table2_retrieval_behavior():
    """表2: 检索行为表"""
    print("\n" + "=" * 80)
    print("表2: 知识库检索行为 (cluster-proxy实测)")
    print("=" * 80)
    print(f"{'问题':<30} {'耗时':<8} {'搜索轮数':<10} {'模式':<15} {'结果数':<8} {'score范围'}")
    print("-" * 80)

    questions = [
        "VPN怎么申请？",
        "邮箱密码忘记了怎么办？",
        "COME3.0怎么安装？",
        "MES报错20432怎么处理？",
        "今天天气怎么样？",
    ]

    session_id = create_session()
    if not session_id:
        print("  无法创建session")
        return

    for q in questions:
        start = time.time()
        events = send_message(session_id, q)
        elapsed = time.time() - start

        tool_results = [e for e in events if e.get('response_type') == 'tool_result' and e.get('data', {}).get('results')]
        tool_calls = [e for e in events if e.get('response_type') == 'tool_call']

        rounds = len(tool_results)
        modes = []
        scores = []
        result_count = 0
        for tr in tool_results:
            data = tr.get('data', {})
            modes.append(data.get('mode', '?'))
            result_count += len(data.get('results', []))
            for r in data.get('results', []):
                if 'score' in r:
                    scores.append(r['score'])

        mode_str = '/'.join(modes) if modes else '无搜索'
        score_range = f"{min(scores):.3f}-{max(scores):.3f}" if scores else 'N/A'

        print(f"{q:<30} {elapsed:<8.1f} {rounds:<10} {mode_str:<15} {result_count:<8} {score_range}")

def table3_config_dump():
    """表3: 配置数据"""
    print("\n" + "=" * 80)
    print("表3: 平台配置数据")
    print("=" * 80)

    # PROCESS_CONFIG
    s, d = api('GET', '/vision-ai-platform/v1/gptBackConfig/queryByTypes/0')
    if s == 200 and isinstance(d, list):
        for c in d:
            key = c.get('configKey', '?')
            val = c.get('configValue', '')
            print(f"  {key}: {val[:120]}")

    # 功能开关
    s, d = api('GET', '/vision-ai-platform/v1/gptBackConfig/queryByTypes/2')
    if s == 200 and isinstance(d, list):
        print(f"\n  功能开关:")
        for c in d:
            print(f"    {c.get('configKey')} = {c.get('configValue')}")

    # 应用总数
    s, d = api('GET', '/vision-ai-platform/v1/appApplicationsClient/selectPermissionAppInfoList')
    if s == 200 and isinstance(d, list):
        total = sum(len(cat.get('appInfoVoList', [])) for cat in d)
        print(f"\n  应用总数: {total}")
        for cat in d:
            apps = cat.get('appInfoVoList', [])
            print(f"    {cat.get('typeName')} ({cat.get('typeCode')}): {len(apps)}个")

def table4_usage_cache():
    """表4: usage + cache信息"""
    print("\n" + "=" * 80)
    print("表4: complete事件usage + cache信息")
    print("=" * 80)

    session_id = create_session()
    if not session_id:
        return

    for q in ["1+1=?", "VPN怎么申请？"]:
        events = send_message(session_id, q)
        for e in events:
            if e.get('response_type') == 'complete':
                usage = e.get('usage') or e.get('data', {}).get('usage', {})
                data = e.get('data', {})
                print(f"\n  Q: {q}")
                print(f"    prompt_tokens: {usage.get('prompt_tokens', '?')}")
                print(f"    completion_tokens: {usage.get('completion_tokens', '?')}")
                print(f"    cached_tokens: {usage.get('cached_tokens', '?')}")
                print(f"    cache_status: {usage.get('cache_status', '?')}")
                print(f"    total_duration_ms: {data.get('total_duration_ms', '?')}")
                print(f"    model_id: {data.get('model_id', '?')}")
                break

if __name__ == '__main__':
    print("vision-ai 编排层探测报告")
    print(f"时间: {time.strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"目标: {HOST}")

    table1_endpoint_status()
    table2_retrieval_behavior()
    table3_config_dump()
    table4_usage_cache()

    print("\n" + "=" * 80)
    print("探测完成")
