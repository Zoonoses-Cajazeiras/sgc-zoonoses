$ErrorActionPreference = "Stop"

$baseUrl = "http://localhost:3000"
$endpoint = "$baseUrl/admin/reports/summary"

$script:aprovados = 0
$script:reprovados = 0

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
    param(
        [string]$Papel
    )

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
        [hashtable]$Headers,
        [string]$Query = ""
    )

    return Invoke-RestMethod `
        -Uri "$endpoint$Query" `
        -Method Get `
        -Headers $Headers
}

function ObterStatus {
    param(
        [string]$Url,
        [hashtable]$Headers = @{}
    )

    try {
        $resposta = Invoke-WebRequest `
            -Uri $Url `
            -Method Get `
            -Headers $Headers `
            -UseBasicParsing `
            -ErrorAction Stop

        return [int]$resposta.StatusCode
    }
    catch {
        if ($null -eq $_.Exception.Response) {
            throw
        }

        return [int]$_.Exception.Response.StatusCode
    }
}

function Somar {
    param($Itens)

    $soma = 0

    foreach ($item in $Itens) {
        $soma += [long]$item.total
    }

    return $soma
}

Clear-Host

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " TESTES INTEGRADOS - RF05" -ForegroundColor Cyan
Write-Host " SGC ZOONOSES" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

try {
    $adminHeaders = Autenticar "ADMIN"
    $tutorHeaders = Autenticar "TUTOR"

    $resumo = Consultar $adminHeaders
}
catch {
    Write-Host ""
    Write-Host "Nao foi possivel iniciar os testes." `
        -ForegroundColor Red

    Write-Host "Confira o backend e as credenciais."
    exit 1
}

Write-Host ""
Write-Host "Executando testes..." -ForegroundColor Cyan
Write-Host ""

Testar "01 - Administrador autorizado" {
    $status = ObterStatus $endpoint $adminHeaders

    Verificar ($status -eq 200) "Esperado HTTP 200."
}

Testar "02 - Usuario sem token bloqueado" {
    $status = ObterStatus $endpoint

    Verificar ($status -eq 401) "Esperado HTTP 401."
}

Testar "03 - Token invalido bloqueado" {
    $status = ObterStatus $endpoint @{
        Authorization = "Bearer token-invalido"
    }

    Verificar ($status -eq 401) "Esperado HTTP 401."
}

Testar "04 - Tutor sem acesso aos relatorios" {
    $status = ObterStatus $endpoint $tutorHeaders

    Verificar ($status -eq 403) "Esperado HTTP 403."
}

Testar "05 - Estrutura completa do resumo" {
    $categorias = @(
        "periodo",
        "tutores",
        "animais",
        "solicitacoes",
        "ocorrencias",
        "atendimentos",
        "campanhas"
    )

    foreach ($categoria in $categorias) {
        Verificar `
            ($null -ne $resumo.$categoria) `
            "Categoria ausente: $categoria"
    }
}

Testar "06 - Consistencia da verificacao dos tutores" {
    $soma = $resumo.tutores.verificados +
        $resumo.tutores.pendentesVerificacao

    Verificar `
        ($soma -eq $resumo.tutores.total) `
        "Total de tutores inconsistente."
}

Testar "07 - Consistencia das contas dos tutores" {
    $soma = $resumo.tutores.ativos +
        $resumo.tutores.inativos

    Verificar `
        ($soma -eq $resumo.tutores.total) `
        "Total de contas inconsistente."
}

Testar "08 - Animais por especie" {
    Verificar `
        ((Somar $resumo.animais.porEspecie) -eq $resumo.animais.total) `
        "Total por especie inconsistente."
}

Testar "09 - Animais por sexo" {
    Verificar `
        ((Somar $resumo.animais.porSexo) -eq $resumo.animais.total) `
        "Total por sexo inconsistente."
}

Testar "10 - Solicitacoes por status" {
    Verificar `
        ((Somar $resumo.solicitacoes.porStatus) -eq $resumo.solicitacoes.total) `
        "Total por status inconsistente."
}

Testar "11 - Solicitacoes por servico" {
    Verificar `
        ((Somar $resumo.solicitacoes.porServico) -eq $resumo.solicitacoes.total) `
        "Total por servico inconsistente."
}

Testar "12 - Ocorrencias por status" {
    Verificar `
        ((Somar $resumo.ocorrencias.porStatus) -eq $resumo.ocorrencias.total) `
        "Total por status inconsistente."
}

Testar "13 - Ocorrencias por tipo" {
    Verificar `
        ((Somar $resumo.ocorrencias.porTipo) -eq $resumo.ocorrencias.total) `
        "Total por tipo inconsistente."
}

Testar "14 - Ocorrencias por periodo" {
    Verificar `
        ((Somar $resumo.ocorrencias.porPeriodo) -eq $resumo.ocorrencias.total) `
        "Total por periodo inconsistente."
}

Testar "15 - Agendamentos por status" {
    Verificar `
        ((Somar $resumo.atendimentos.porStatus) -eq $resumo.atendimentos.total) `
        "Total por status inconsistente."
}

Testar "16 - Agendamentos por servico" {
    Verificar `
        ((Somar $resumo.atendimentos.porServico) -eq $resumo.atendimentos.total) `
        "Total por servico inconsistente."
}

Testar "17 - Agendamentos por periodo" {
    Verificar `
        ((Somar $resumo.atendimentos.porPeriodo) -eq $resumo.atendimentos.total) `
        "Total por periodo inconsistente."
}

Testar "18 - Campanhas por status" {
    Verificar `
        ((Somar $resumo.campanhas.porStatus) -eq $resumo.campanhas.total) `
        "Total de campanhas inconsistente."
}

Testar "19 - Filtro por periodo valido" {
    $dados = Consultar $adminHeaders `
        "?inicio=2026-12-01&fim=2026-12-31"

    Verificar `
        ($dados.periodo.inicio -eq "2026-12-01") `
        "Data inicial incorreta."

    Verificar `
        ($dados.periodo.fim -eq "2026-12-31") `
        "Data final incorreta."
}

Testar "20 - Filtro somente com data inicial" {
    $dados = Consultar $adminHeaders `
        "?inicio=2026-12-01"

    Verificar `
        ($dados.periodo.inicio -eq "2026-12-01") `
        "Data inicial incorreta."

    Verificar `
        ($null -eq $dados.periodo.fim) `
        "Data final deveria ser nula."
}

Testar "21 - Filtro somente com data final" {
    $dados = Consultar $adminHeaders `
        "?fim=2026-12-31"

    Verificar `
        ($dados.periodo.fim -eq "2026-12-31") `
        "Data final incorreta."

    Verificar `
        ($null -eq $dados.periodo.inicio) `
        "Data inicial deveria ser nula."
}

Testar "22 - Filtro com inicio e fim no mesmo dia" {
    $status = ObterStatus `
        "$endpoint`?inicio=2026-12-17&fim=2026-12-17" `
        $adminHeaders

    Verificar ($status -eq 200) "Esperado HTTP 200."
}

Testar "23 - Periodo invertido rejeitado" {
    $status = ObterStatus `
        "$endpoint`?inicio=2026-12-31&fim=2026-12-01" `
        $adminHeaders

    Verificar ($status -eq 400) "Esperado HTTP 400."
}

Testar "24 - Data inexistente rejeitada" {
    $status = ObterStatus `
        "$endpoint`?inicio=2026-02-30" `
        $adminHeaders

    Verificar ($status -eq 400) "Esperado HTTP 400."
}

Testar "25 - Formato de data invalido rejeitado" {
    $status = ObterStatus `
        "$endpoint`?inicio=data-invalida" `
        $adminHeaders

    Verificar ($status -eq 400) "Esperado HTTP 400."
}

Testar "26 - Periodo sem registros" {
    $dados = Consultar $adminHeaders `
        "?inicio=1900-01-01&fim=1900-01-01"

    $categorias = @(
        "tutores",
        "animais",
        "solicitacoes",
        "ocorrencias",
        "atendimentos",
        "campanhas"
    )

    foreach ($categoria in $categorias) {
        Verificar `
            ($dados.$categoria.total -eq 0) `
            "Esperado zero em $categoria."
    }
}

Testar "27 - Resumo sem dados pessoais sensiveis" {
    $json = $resumo | ConvertTo-Json -Depth 20

    $camposProibidos = @(
        "senhaHash",
        "password",
        "email",
        "cpf",
        "telefone",
        "endereco",
        "accessToken"
    )

    foreach ($campo in $camposProibidos) {
        Verificar `
            ($json -notmatch ('"' + $campo + '"\s*:')) `
            "Campo indevido encontrado: $campo"
    }
}

Testar "28 - Opcoes dos filtros disponiveis" {
    Verificar `
        ($null -ne $resumo.opcoesFiltros) `
        "Opcoes dos filtros ausentes."

    Verificar `
        (@($resumo.opcoesFiltros.servicos).Count -gt 0) `
        "Nenhum servico disponivel."

    Verificar `
        (@($resumo.opcoesFiltros.tiposOcorrencia).Count -gt 0) `
        "Nenhum tipo de ocorrencia disponivel."
}

Testar "29 - Filtros combinados de solicitacoes" {
    $servico = $resumo.opcoesFiltros.servicos |
        Select-Object -First 1

    $dados = Consultar $adminHeaders `
        "?inicio=2026-12-01&fim=2026-12-31&statusSolicitacao=CONCLUIDA&servicoSolicitacaoId=$($servico.id)"

    foreach ($item in $dados.solicitacoes.porStatus) {
        Verificar `
            ($item.nome -eq "CONCLUIDA") `
            "Status incorreto."
    }

    foreach ($item in $dados.solicitacoes.porServico) {
        Verificar `
            ($item.nome -eq $servico.nome) `
            "Servico incorreto."
    }

    Verificar `
        ((Somar $dados.solicitacoes.porServico) -eq $dados.solicitacoes.total) `
        "Total inconsistente."
}

Testar "30 - Filtros combinados de ocorrencias" {
    $tipo = $resumo.opcoesFiltros.tiposOcorrencia |
        Select-Object -First 1

    $dados = Consultar $adminHeaders `
        "?inicio=2026-12-01&fim=2026-12-31&statusOcorrencia=RESOLVIDA&tipoOcorrenciaId=$($tipo.id)"

    foreach ($item in $dados.ocorrencias.porStatus) {
        Verificar `
            ($item.nome -eq "RESOLVIDA") `
            "Status incorreto."
    }

    foreach ($item in $dados.ocorrencias.porTipo) {
        Verificar `
            ($item.nome -eq $tipo.nome) `
            "Tipo incorreto."
    }

    Verificar `
        ((Somar $dados.ocorrencias.porPeriodo) -eq $dados.ocorrencias.total) `
        "Total mensal inconsistente."
}

Testar "31 - Filtros combinados de agendamentos" {
    $servico = $resumo.opcoesFiltros.servicos |
        Select-Object -First 1

    $dados = Consultar $adminHeaders `
        "?inicio=2026-12-01&fim=2026-12-31&statusAgendamento=REALIZADO&servicoAgendamentoId=$($servico.id)"

    foreach ($item in $dados.atendimentos.porStatus) {
        Verificar `
            ($item.nome -eq "REALIZADO") `
            "Status incorreto."
    }

    foreach ($item in $dados.atendimentos.porServico) {
        Verificar `
            ($item.nome -eq $servico.nome) `
            "Servico incorreto."
    }

    Verificar `
        ((Somar $dados.atendimentos.porPeriodo) -eq $dados.atendimentos.total) `
        "Total mensal inconsistente."
}

Testar "32 - Independencia entre categorias" {
    $dados = Consultar $adminHeaders `
        "?statusSolicitacao=CONCLUIDA"

    foreach ($categoria in @(
        "tutores",
        "animais",
        "ocorrencias",
        "atendimentos",
        "campanhas"
    )) {
        Verificar `
            ($dados.$categoria.total -eq $resumo.$categoria.total) `
            "Filtro interferiu em $categoria."
    }
}

Testar "33 - Status invalidos rejeitados" {
    foreach ($campo in @(
        "statusSolicitacao",
        "statusOcorrencia",
        "statusAgendamento"
    )) {
        $status = ObterStatus `
            "$endpoint`?$campo=INVALIDO" `
            $adminHeaders

        Verificar `
            ($status -eq 400) `
            "Esperado HTTP 400 para $campo."
    }
}

Testar "34 - Identificadores invalidos rejeitados" {
    foreach ($campo in @(
        "servicoSolicitacaoId",
        "tipoOcorrenciaId",
        "servicoAgendamentoId"
    )) {
        $status = ObterStatus `
            "$endpoint`?$campo=id-invalido" `
            $adminHeaders

        Verificar `
            ($status -eq 400) `
            "Esperado HTTP 400 para $campo."
    }
}

Testar "35 - Tutor bloqueado nos filtros combinados" {
    $status = ObterStatus `
        "$endpoint`?statusSolicitacao=CONCLUIDA" `
        $tutorHeaders

    Verificar `
        ($status -eq 403) `
        "Esperado HTTP 403."
}

Testar "36 - Agenda retorna todos os registros do dia" {
    $urlAgenda = "$baseUrl/admin/appointments"

    $resposta = Invoke-RestMethod `
        -Uri $urlAgenda `
        -Headers $adminHeaders

    $todos = @($resposta | ForEach-Object { $_ })

    Verificar `
        ($todos.Count -gt 0) `
        "Nenhum agendamento para validar."

    $primeiro = $todos[0]

    $fuso = [TimeSpan]::FromHours(-3)

    $dataInicial = [DateTimeOffset]$primeiro.inicio

    $dia = $dataInicial.ToOffset($fuso).ToString("yyyy-MM-dd")

    $esperados = @($todos | Where-Object {
        $data = [DateTimeOffset]$_.inicio

        $data.ToOffset($fuso).ToString("yyyy-MM-dd") -eq $dia
    })

    $respostaFiltrada = Invoke-RestMethod `
        -Uri "$urlAgenda`?inicio=$dia&fim=$dia" `
        -Headers $adminHeaders

    $filtrados = @(
        $respostaFiltrada | ForEach-Object { $_ }
    )

    Verificar `
        ($filtrados.Count -eq $esperados.Count) `
        "Quantidade de agendamentos incorreta."

    foreach ($item in $esperados) {
        Verificar `
            ($filtrados.id -contains $item.id) `
            "Agendamento ausente no filtro."
    }
}

Testar "37 - Agenda rejeita periodo invertido" {
    $status = ObterStatus `
        "$baseUrl/admin/appointments?inicio=2026-12-31&fim=2026-12-01" `
        $adminHeaders

    Verificar ($status -eq 400) "Esperado HTTP 400."
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " RESULTADO FINAL" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

Write-Host "Aprovados: $script:aprovados" -ForegroundColor Green
Write-Host "Reprovados: $script:reprovados" -ForegroundColor Red
Write-Host "Total: $($script:aprovados + $script:reprovados)"

Remove-Variable adminHeaders, tutorHeaders `
    -ErrorAction SilentlyContinue

if ($script:reprovados -gt 0) {
    exit 1
}

Write-Host ""
Write-Host "Todos os testes passaram!" -ForegroundColor Green

exit 0