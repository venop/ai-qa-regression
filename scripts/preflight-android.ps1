# 모바일 실습 사전 점검 (Windows PowerShell)
# 사용: 실습 폴더에서  powershell -ExecutionPolicy Bypass -File scripts\preflight-android.ps1
# 경고가 하나라도 있으면 해결하고 다시 실행한 뒤 배치를 시작한다.

param(
    [int]$MinHostFreeGB = 4,          # PC 여유 메모리 최소값
    [int]$MaxEmulatorUptimeHours = 6, # 에뮬레이터 연속 구동 상한 (넘으면 콜드 부팅 권장)
    [int]$MinDeviceAvailMB = 800      # 에뮬레이터 내부 여유 메모리 최소값
)

$warn = 0
function Ok($msg)   { Write-Host "[OK]   $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "[경고] $msg" -ForegroundColor Yellow; $script:warn++ }

# 1. 도구
foreach ($tool in @("adb", "maestro", "java")) {
    if (Get-Command $tool -ErrorAction SilentlyContinue) { Ok "$tool 확인" }
    else { Warn "$tool 을 찾을 수 없음 (PATH 확인)" }
}

# 2. PC 여유 메모리
$os = Get-CimInstance Win32_OperatingSystem
$freeGB = [math]::Round($os.FreePhysicalMemory / 1MB, 1)
if ($freeGB -ge $MinHostFreeGB) { Ok "PC 여유 메모리 ${freeGB}GB" }
else { Warn "PC 여유 메모리 ${freeGB}GB (기준 ${MinHostFreeGB}GB). 게임·런처 등을 종료" }

# 메모리를 많이 쓰는 프로세스 상위 5개
Write-Host "       메모리 사용 상위 프로세스:"
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 5 |
    ForEach-Object { Write-Host ("         {0,-30} {1,6} MB" -f $_.ProcessName, [math]::Round($_.WorkingSet64 / 1MB)) }

# 3. 에뮬레이터 연결
if (-not (Get-Command adb -ErrorAction SilentlyContinue)) {
    Warn "adb가 없어 에뮬레이터 점검을 건너뜀"
} else {
    $devices = adb devices | Select-String "device$"
    if (-not $devices) {
        Warn "연결된 에뮬레이터 없음"
    } else {
        Ok "에뮬레이터 연결: $($devices.Count)대"

        # 4. 에뮬레이터 구동 시간
        $uptime = (adb shell cat /proc/uptime) -split " " | Select-Object -First 1
        if ($uptime) {
            $hours = [math]::Round([double]$uptime / 3600, 1)
            if ($hours -le $MaxEmulatorUptimeHours) { Ok "에뮬레이터 구동 ${hours}시간" }
            else { Warn "에뮬레이터 구동 ${hours}시간 (기준 ${MaxEmulatorUptimeHours}시간). 콜드 부팅 권장" }
        }

        # 5. 에뮬레이터 내부 여유 메모리
        $memLine = adb shell cat /proc/meminfo | Select-String "MemAvailable"
        if ($memLine) {
            $kb = [double](($memLine.ToString() -split "\s+")[1])
            $mb = [math]::Round($kb / 1024)
            if ($mb -ge $MinDeviceAvailMB) { Ok "에뮬레이터 여유 메모리 ${mb}MB" }
            else { Warn "에뮬레이터 여유 메모리 ${mb}MB (기준 ${MinDeviceAvailMB}MB). 콜드 부팅 권장" }
        }

        # 6. 부팅 완료 여부
        $boot = (adb shell getprop sys.boot_completed).Trim()
        if ($boot -eq "1") { Ok "부팅 완료" } else { Warn "부팅이 끝나지 않음" }
    }
}

Write-Host ""
if ($warn -eq 0) { Write-Host "점검 통과. 배치를 시작해도 됩니다." -ForegroundColor Green; exit 0 }
else { Write-Host "경고 $warn 건. 해결 후 다시 실행하세요." -ForegroundColor Yellow; exit 1 }
