$ErrorActionPreference = "Stop"

$baseUrl = "http://localhost:3000"
$adminUrl = "$baseUrl/admin/appointments"
$tutorUrl = "$baseUrl/appointments/my"

$script:aprovados = 0
$script:reprovados = 0
$script:ignorados = 0

function Testar {
    param(
        [string]$Nome,
        [scriptblock]$Teste
    )

    try {
        & $Teste
        $script:aprovados++

        Write-Host "[PASSOU] $Nome" -ForegroundColor Green
    }
    catch {
        $script:reprovados++

        Write-Host "[FALHOU] $Nome" -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Yellow
    }
}

function Ignorar {
    param([string]$Nome)

    $script:ignorados++

    Write-Host "[IGNORADO] $Nome" -ForegroundColor Yellow
}

function Verificar {
    param(
        [bool]$Condicao,
        [string]$Mensagem
    )

    if (-not $Condicao) {
        throw $Mensagem
    }
}

function Autenticar {
    param([string]$Papel)

    Write-Host ""
    Write-Host "Login da conta $Papel" -ForegroundColor Cyan

    $email = Read-Host "E-mail"
    $senhaSegura = Read-Host "Senha" -AsSecureString

    $credencial = New-Object System.Net.NetworkCredential(
        "",
        $senhaSegura
    )

    $body = @{
        email = $email.Trim().ToLower()
        password = $credencial.Password
    } | ConvertTo-Json

    try {
        $login = Invoke-RestMethod `
            -Uri "$baseUrl/auth/login" `
            -Method Post `
            -ContentType "application/json" `
            -Body $body

        Verificar `
            ($login.user.papel -eq $Papel) `
            "A conta informada nao possui o papel $Papel."

        Verificar `
            (-not [string]::IsNullOrWhiteSpace($login.accessToken)) `
            "Token nao retornado."

        return @{
            Authorization = "Bearer $($login.accessToken)"
        }
    }
    finally {
        Remove-Variable body, credencial, senhaSegura `
            -ErrorAction SilentlyContinue
    }
}

function Consultar {
    param(
        [string]$Url,
        [hashtable]$Headers
    )

    $resposta = Invoke-RestMethod `
        -Uri $Url `
        -Method Get `
        -Headers $Headers

    return $resposta
}

function ObterStatus {
    param(
        [string]$Url,
        [hashtable]$Headers = @{},
        [string]$Metodo = "Get",
        [string]$Body = ""
    )

    try {
        $parametros = @{
            Uri = $Url
            Method = $Metodo
            Headers = $Headers
            UseBasicParsing = $true
            ErrorAction = "Stop"
        }

        if ($Body) {
            $parametros.Body = $Body
            $parametros.ContentType = "application/json"
        }

        $resposta = Invoke-WebRequest @parametros

        return [int]$resposta.StatusCode
    }
    catch {
        if ($null -eq $_.Exception.Response) {
            throw
        }

        return [int]$_.Exception.Response.StatusCode
    }
}

Clear-Host

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " TESTES INTEGRADOS - RF04" -ForegroundColor Cyan
Write-Host " SGC ZOONOSES" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

try {
    $adminHeaders = Autenticar "ADMIN"
    $tutorHeaders = Autenticar "TUTOR"
}
catch {
    Write-Host "Nao foi possivel autenticar." -ForegroundColor Red
    Write-Host "Confira o backend e as credenciais."

    exit 1
}

$inicio = "2020-01-01"
$fim = "2035-12-31"

$urlPeriodo = "$adminUrl`?inicio=$inicio&fim=$fim"

$idInexistente = [guid]::NewGuid().ToString()

try {
    $agendamentosAdmin = @(
        Consultar $urlPeriodo $adminHeaders
    )

    $agendamentosTutor = @(
        Consultar $tutorUrl $tutorHeaders
    )

    $responsaveis = Consultar `
        "$adminUrl/responsaveis" `
        $adminHeaders
}
catch {
    Write-Host "Falha ao consultar os dados iniciais." `
        -ForegroundColor Red

    Write-Host $_.Exception.Message

    exit 1
}

Write-Host ""
Write-Host "Executando testes..." -ForegroundColor Cyan
Write-Host ""

# ========================================
# PERMISSOES ADMINISTRATIVAS
# ========================================

Testar "01 - Administrador pode listar agendamentos" {
    $status = ObterStatus $urlPeriodo $adminHeaders

    Verificar ($status -eq 200) "Esperado HTTP 200."
}

Testar "02 - Listagem administrativa exige autenticacao" {
    $status = ObterStatus $urlPeriodo

    Verificar ($status -eq 401) "Esperado HTTP 401."
}

Testar "03 - Token invalido bloqueado" {
    $status = ObterStatus $urlPeriodo @{
        Authorization = "Bearer token-invalido"
    }

    Verificar ($status -eq 401) "Esperado HTTP 401."
}

Testar "04 - Tutor nao pode listar agendamentos administrativos" {
    $status = ObterStatus $urlPeriodo $tutorHeaders

    Verificar ($status -eq 403) "Esperado HTTP 403."
}

Testar "05 - Administrador pode consultar responsaveis" {
    $status = ObterStatus `
        "$adminUrl/responsaveis" `
        $adminHeaders

    Verificar ($status -eq 200) "Esperado HTTP 200."
}

Testar "06 - Tutor nao pode consultar responsaveis administrativos" {
    $status = ObterStatus `
        "$adminUrl/responsaveis" `
        $tutorHeaders

    Verificar ($status -eq 403) "Esperado HTTP 403."
}

Testar "07 - Responsaveis exigem autenticacao" {
    $status = ObterStatus "$adminUrl/responsaveis"

    Verificar ($status -eq 401) "Esperado HTTP 401."
}

# ========================================
# RN32 - EQUIPES E RESPONSAVEIS
# ========================================

Testar "08 - Estrutura das opcoes de responsaveis" {
    $campos = @(
        "equipes",
        "responsaveis",
        "recursos"
    )

    foreach ($campo in $campos) {
        Verificar `
            ($responsaveis.PSObject.Properties.Name -contains $campo) `
            "Campo ausente: $campo"
    }
}

Testar "09 - Responsaveis possuem papeis permitidos" {
    foreach ($usuario in $responsaveis.responsaveis) {
        Verificar `
            ($usuario.papel -in @("ADMIN", "EQUIPE")) `
            "Responsavel com papel nao permitido."
    }
}

Testar "10 - Responsaveis possuem identificacao" {
    foreach ($usuario in $responsaveis.responsaveis) {
        Verificar `
            (-not [string]::IsNullOrWhiteSpace($usuario.id)) `
            "Responsavel sem ID."

        Verificar `
            (-not [string]::IsNullOrWhiteSpace($usuario.nome)) `
            "Responsavel sem nome."
    }
}

# ========================================
# LISTAGEM ADMINISTRATIVA
# ========================================

Testar "11 - Agendamentos possuem status validos" {
    $statusValidos = @(
        "AGENDADO",
        "CONFIRMADO",
        "REALIZADO",
        "CANCELADO",
        "NAO_COMPARECEU"
    )

    foreach ($item in $agendamentosAdmin) {
        Verificar `
            ($item.status -in $statusValidos) `
            "Status invalido encontrado: $($item.status)"
    }
}

Testar "12 - Horario final posterior ao inicial" {
    foreach ($item in $agendamentosAdmin) {
        $dataInicio = [DateTimeOffset]::Parse(
            [string]$item.inicio
        )

        $dataFim = [DateTimeOffset]::Parse(
            [string]$item.fim
        )

        Verificar `
            ($dataFim -gt $dataInicio) `
            "Agendamento com horario final invalido."
    }
}

Testar "13 - Agendamentos possuem local" {
    foreach ($item in $agendamentosAdmin) {
        Verificar `
            (-not [string]::IsNullOrWhiteSpace($item.local)) `
            "Agendamento sem local."
    }
}

Testar "14 - Agendamentos vinculados a solicitacoes" {
    foreach ($item in $agendamentosAdmin) {
        Verificar `
            ($null -ne $item.solicitacao) `
            "Agendamento sem solicitacao."

        Verificar `
            (-not [string]::IsNullOrWhiteSpace(
                $item.solicitacao.protocolo
            )) `
            "Solicitacao sem protocolo."
    }
}

Testar "15 - Data inicial invalida rejeitada" {
    $status = ObterStatus `
        "$adminUrl`?inicio=data-invalida&fim=$fim" `
        $adminHeaders

    Verificar ($status -eq 400) "Esperado HTTP 400."
}

Testar "16 - Data final invalida rejeitada" {
    $status = ObterStatus `
        "$adminUrl`?inicio=$inicio&fim=data-invalida" `
        $adminHeaders

    Verificar ($status -eq 400) "Esperado HTTP 400."
}

# ========================================
# CONSULTA DO TUTOR
# ========================================

Testar "17 - Tutor pode consultar seus agendamentos" {
    $status = ObterStatus $tutorUrl $tutorHeaders

    Verificar ($status -eq 200) "Esperado HTTP 200."
}

Testar "18 - Consulta do tutor exige autenticacao" {
    $status = ObterStatus $tutorUrl

    Verificar ($status -eq 401) "Esperado HTTP 401."
}

Testar "19 - Administrador nao acessa rota exclusiva do tutor" {
    $status = ObterStatus $tutorUrl $adminHeaders

    Verificar ($status -eq 403) "Esperado HTTP 403."
}

Testar "20 - ID invalido rejeitado no detalhamento" {
    $status = ObterStatus `
        "$tutorUrl/id-invalido" `
        $tutorHeaders

    Verificar ($status -eq 400) "Esperado HTTP 400."
}

Testar "21 - Agendamento inexistente retorna 404" {
    $status = ObterStatus `
        "$tutorUrl/$idInexistente" `
        $tutorHeaders

    Verificar ($status -eq 404) "Esperado HTTP 404."
}

if ($agendamentosTutor.Count -gt 0) {
    Testar "22 - Tutor pode detalhar seus agendamentos" {
        foreach ($item in $agendamentosTutor) {
            $status = ObterStatus `
                "$tutorUrl/$($item.id)" `
                $tutorHeaders

            Verificar ($status -eq 200) "Esperado HTTP 200."
        }
    }

    Testar "23 - Detalhamento corresponde ao agendamento solicitado" {
        foreach ($item in $agendamentosTutor) {
            $detalhe = Consultar `
                "$tutorUrl/$($item.id)" `
                $tutorHeaders

            Verificar `
                ($detalhe.id -eq $item.id) `
                "ID do detalhamento incorreto."

            Verificar `
                ($detalhe.status -eq $item.status) `
                "Status do detalhamento incorreto."

            Verificar `
                ($detalhe.solicitacao.protocolo -eq
                    $item.solicitacao.protocolo) `
                "Protocolo do detalhamento incorreto."
        }
    }

    Testar "24 - Consulta do tutor nao expoe dados internos" {
        $json = $agendamentosTutor |
            ConvertTo-Json -Depth 20

        $camposProibidos = @(
            "senhaHash",
            "email",
            "cpf",
            "telefone",
            "observacoes",
            "criadoPorId",
            "organizacaoId"
        )

        foreach ($campo in $camposProibidos) {
            Verificar `
                ($json -notmatch ('"' + $campo + '"\s*:')) `
                "Campo interno encontrado: $campo"
        }
    }
}
else {
    Ignorar "22 - Tutor sem agendamentos para detalhar"
    Ignorar "23 - Tutor sem agendamentos para comparar"
    Ignorar "24 - Tutor sem registros para verificar privacidade"
}

$idsTutor = @(
    $agendamentosTutor | ForEach-Object { $_.id }
)

$agendamentosOutros = @(
    $agendamentosAdmin | Where-Object {
        $_.id -notin $idsTutor
    }
)

if ($agendamentosOutros.Count -gt 0) {
    Testar "25 - Tutor nao acessa agendamento de outro tutor" {
        foreach ($item in $agendamentosOutros) {
            $status = ObterStatus `
                "$tutorUrl/$($item.id)" `
                $tutorHeaders

            Verificar `
                ($status -eq 404) `
               "Esperado HTTP 404. Recebido HTTP $status."
        }
    }
}
else {
    Ignorar "25 - Sem agendamentos externos para testar"
}

# ========================================
# OPERACOES DE ESCRITA BLOQUEADAS
# ========================================

Testar "26 - Tutor nao pode criar agendamento administrativo" {
    $status = ObterStatus `
        $adminUrl `
        $tutorHeaders `
        "Post" `
        "{}"

    Verificar ($status -eq 403) "Esperado HTTP 403."
}

Testar "27 - Criacao exige autenticacao" {
    $status = ObterStatus `
        $adminUrl `
        @{} `
        "Post" `
        "{}"

    Verificar ($status -eq 401) "Esperado HTTP 401."
}

Testar "28 - Tutor nao pode alterar status administrativo" {
    $status = ObterStatus `
        "$adminUrl/$idInexistente/status" `
        $tutorHeaders `
        "Patch" `
        '{"status":"REALIZADO"}'

    Verificar ($status -eq 403) "Esperado HTTP 403."
}

Testar "29 - Alteracao de status exige autenticacao" {
    $status = ObterStatus `
        "$adminUrl/$idInexistente/status" `
        @{} `
        "Patch" `
        '{"status":"REALIZADO"}'

    Verificar ($status -eq 401) "Esperado HTTP 401."
}

# ========================================
# DIAGNOSTICO DOS REGISTROS EXISTENTES
# ========================================

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " DIAGNOSTICO DOS AGENDAMENTOS" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

Write-Host "Agendamentos administrativos: $($agendamentosAdmin.Count)"
Write-Host "Agendamentos do tutor: $($agendamentosTutor.Count)"
Write-Host "Equipes disponiveis: $(@($responsaveis.equipes).Count)"
Write-Host "Responsaveis disponiveis: $(@($responsaveis.responsaveis).Count)"
Write-Host "Recursos disponiveis: $(@($responsaveis.recursos).Count)"

$semResponsavel = @(
    $agendamentosAdmin | Where-Object {
        -not $_.equipeId -and
        -not $_.responsavelUsuarioId
    }
)

$statusInconsistente = @(
    $agendamentosAdmin | Where-Object {
        (
            $_.status -in @("AGENDADO", "CONFIRMADO") -and
            $_.solicitacao.status -ne "AGENDADA"
        ) -or (
            $_.status -eq "REALIZADO" -and
            $_.solicitacao.status -ne "CONCLUIDA"
        )
    }
)

$canceladosSemMotivo = @(
    $agendamentosAdmin | Where-Object {
        $_.status -eq "CANCELADO" -and
        [string]::IsNullOrWhiteSpace(
            $_.motivoCancelamento
        )
    }
)

Write-Host ""
Write-Host "Agendamentos sem equipe ou responsavel: $($semResponsavel.Count)"
Write-Host "Possiveis inconsistencias de status: $($statusInconsistente.Count)"
Write-Host "Cancelamentos sem motivo: $($canceladosSemMotivo.Count)"

if ($statusInconsistente.Count -gt 0) {
    Write-Host ""
    Write-Host "Registros para investigacao:" -ForegroundColor Yellow

    foreach ($item in $statusInconsistente) {
        [PSCustomObject]@{
            Protocolo = $item.solicitacao.protocolo
            Agendamento = $item.status
            Solicitacao = $item.solicitacao.status
            Inicio = $item.inicio
            CriadoEm = $item.createdAt
        } | Format-List
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " RESULTADO FINAL" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

Write-Host "Aprovados: $script:aprovados" -ForegroundColor Green
Write-Host "Reprovados: $script:reprovados" -ForegroundColor Red
Write-Host "Ignorados: $script:ignorados" -ForegroundColor Yellow

$total = $script:aprovados +
    $script:reprovados +
    $script:ignorados

Write-Host "Total: $total"

Remove-Variable adminHeaders, tutorHeaders `
    -ErrorAction SilentlyContinue

if ($script:reprovados -gt 0) {
    exit 1
}

Write-Host ""

if ($script:ignorados -gt 0) {
    Write-Host "Testes executados passaram. Existem cenarios pendentes." `
        -ForegroundColor Yellow
}
else {
    Write-Host "Todos os testes passaram!" `
        -ForegroundColor Green
}

exit 0