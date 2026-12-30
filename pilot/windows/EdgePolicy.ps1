function Get-LiveOrigin([string]$Url) {
    if ($Url -notmatch '^https://[^/?#@\s\\]+/?$' -or
        ![uri]::IsWellFormedUriString($Url, [UriKind]::Absolute)) {
        throw 'Nur die HTTPS-Stammadresse von Leo Live ohne Zugangsdaten angeben.'
    }
    return ([uri]$Url).AbsoluteUri
}

function Get-EdgeState([string]$Json, [string]$Origin) {
    if (!$Json.TrimStart().StartsWith('[')) { return 'Ungueltig' }
    # Wrapper erhaelt auch leere Listen und Listen mit einem Element unter PS 5.1.
    try { $entries = (ConvertFrom-Json -InputObject ('{"liste":' + $Json + '}') -ErrorAction Stop).liste }
    catch { return 'Ungueltig' }
    if ($entries -isnot [array]) { return 'Ungueltig' }
    $hits = @()
    foreach ($entry in $entries) {
        if ($entry.url -isnot [string] -or ![uri]::IsWellFormedUriString($entry.url, [UriKind]::Absolute)) {
            return 'Ungueltig'
        }
        if (([uri]$entry.url).AbsoluteUri -ceq $Origin) { $hits += $entry }
    }
    if ($hits.Count -eq 0) { return 'Fehlt' }
    if ($hits.Count -gt 1) { return 'Doppelt' }
    $item = $hits[0]
    if ($item.default_launch_container -cne 'window' -or
        $item.create_desktop_shortcut -isnot [bool] -or !$item.create_desktop_shortcut -or
        $item.install_as_shortcut) { return 'Abweichend' }
    return 'Passend'
}
