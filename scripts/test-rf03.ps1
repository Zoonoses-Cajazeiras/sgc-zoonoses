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


$ocorrenciasUrl = "$baseUrl/occurrences"
$adminOcorrenciasUrl = "$baseUrl/admin/occurrences"

$marca = "TESTE AUTOMATIZADO RF03 - " +
    (Get-Date -Format "yyyyMMdd-HHmmss") +
    "-" + ([guid]::NewGuid().ToString("N").Substring(0, 8))

$idInexistente = [guid]::NewGuid().ToString()

function Enviar {
    param(
        [string]$Url,
        [hashtable]$Headers,
        [string]$Metodo,
        [hashtable]$Dados
    )

    try {
        $resposta = Invoke-RestMethod `
            -Uri $Url `
            -Headers $Headers `
            -Method $Metodo `
            -ContentType "application/json" `
            -Body ($Dados | ConvertTo-Json -Depth 10)

        return $resposta
    }
    catch {
        if ($_.ErrorDetails.Message) {
            Write-Host $_.ErrorDetails.Message `
                -ForegroundColor Yellow
        }

        throw
    }
}

function Etapa {
    param(
        [string]$Nome,
        [scriptblock]$Acao
    )

    $falhasAntes = $script:reprovados

    Testar $Nome $Acao

    if ($script:reprovados -gt $falhasAntes) {
        throw "Fluxo interrompido para evitar alteracoes indevidas."
    }
}

function DadosOcorrencia {
    param([string]$Identificacao)

    return @{
        tipoOcorrenciaId = $tipo.id
        dataOcorrencia = (Get-Date).AddDays(-1).ToString("yyyy-MM-dd")
        endereco = "$marca - Endereco ficticio"
        descricao = "$marca - $Identificacao"
        informacoesAdicionais = "Registro exclusivo para teste de software."
    }
}

Clear-Host

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " REGRESSAO AUTOMATIZADA - RF03" -ForegroundColor Cyan
Write-Host " SGC ZOONOSES" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

Write-Host ""
Write-Host "Identificacao: $marca"
Write-Host "Execute somente em ambiente de testes." -ForegroundColor Yellow
Write-Host "Serao criadas duas ocorrencias ficticias."
Write-Host "Os registros permanecerao no banco."
Write-Host "Nenhuma ocorrencia anterior sera alterada."

$confirmacao = Read-Host "Digite SIM para continuar"

if ($confirmacao -ne "SIM") {
    Write-Host "Execucao cancelada."
    exit 0
}

try {
    $adminHeaders = Autenticar "ADMIN"
    $tutorHeaders = Autenticar "TUTOR"

    $tipos = @(
        Consultar "$ocorrenciasUrl/types" $tutorHeaders
    )

    $animais = @(
        Consultar "$baseUrl/animals/my-animals" $tutorHeaders |
            Where-Object { $_.ativo -eq $true }
    )

    Verificar ($tipos.Count -gt 0) "Nenhum tipo disponivel."
    Verificar ($animais.Count -gt 0) "Nenhum animal ativo disponivel."

    $tipo = $tipos | Select-Object -First 1
    $animal = $animais | Select-Object -First 1

    Write-Host ""
    Write-Host "Tipo: $($tipo.nome)"
    Write-Host "Animal: $($animal.nome)"
    Write-Host ""

    # ========================================
    # AUTENTICACAO E PERMISSOES
    # ========================================

    Etapa "01 - Tutor consulta tipos de ocorrencia" {
        Verificar ($tipos.Count -gt 0) "Lista vazia."
        Verificar ($null -ne $tipo.id) "Tipo sem ID."
    }

    Etapa "02 - Tipos exigem autenticacao" {
        $status = ObterStatus "$ocorrenciasUrl/types"
        Verificar ($status -eq 401) "Esperado HTTP 401."
    }

    Etapa "03 - Tutor consulta suas ocorrencias" {
        $status = ObterStatus "$ocorrenciasUrl/my" $tutorHeaders
        Verificar ($status -eq 200) "Esperado HTTP 200."
    }

    Etapa "04 - Listagem do tutor exige autenticacao" {
        $status = ObterStatus "$ocorrenciasUrl/my"
        Verificar ($status -eq 401) "Esperado HTTP 401."
    }

    Etapa "05 - Admin nao acessa rota exclusiva do tutor" {
        $status = ObterStatus "$ocorrenciasUrl/my" $adminHeaders
        Verificar ($status -eq 403) "Esperado HTTP 403."
    }

    Etapa "06 - Admin consulta ocorrencias" {
        $status = ObterStatus $adminOcorrenciasUrl $adminHeaders
        Verificar ($status -eq 200) "Esperado HTTP 200."
    }

    Etapa "07 - Tutor nao acessa listagem administrativa" {
        $status = ObterStatus $adminOcorrenciasUrl $tutorHeaders
        Verificar ($status -eq 403) "Esperado HTTP 403."
    }

    Etapa "08 - Listagem administrativa exige autenticacao" {
        $status = ObterStatus $adminOcorrenciasUrl
        Verificar ($status -eq 401) "Esperado HTTP 401."
    }

    Etapa "09 - Criacao exige autenticacao" {
        $status = ObterStatus $ocorrenciasUrl @{} "Post" "{}"
        Verificar ($status -eq 401) "Esperado HTTP 401."
    }

    Etapa "10 - Admin nao cria ocorrencia como tutor" {
        $status = ObterStatus $ocorrenciasUrl $adminHeaders "Post" "{}"
        Verificar ($status -eq 403) "Esperado HTTP 403."
    }

    # ========================================
    # VALIDACOES
    # ========================================

    Etapa "11 - Data futura rejeitada" {
        $dados = DadosOcorrencia "Data futura"
        $dados.dataOcorrencia = (Get-Date).AddDays(10).ToString("yyyy-MM-dd")

        $status = ObterStatus `
            $ocorrenciasUrl $tutorHeaders "Post" `
            ($dados | ConvertTo-Json)

        Verificar ($status -eq 400) "Esperado HTTP 400."
    }

    Etapa "12 - Tipo inexistente rejeitado" {
        $dados = DadosOcorrencia "Tipo inexistente"
        $dados.tipoOcorrenciaId = $idInexistente

        $status = ObterStatus `
            $ocorrenciasUrl $tutorHeaders "Post" `
            ($dados | ConvertTo-Json)

        Verificar ($status -eq 404) "Esperado HTTP 404."
    }

    Etapa "13 - Animal inexistente rejeitado" {
        $dados = DadosOcorrencia "Animal inexistente"
        $dados.animalId = $idInexistente

        $status = ObterStatus `
            $ocorrenciasUrl $tutorHeaders "Post" `
            ($dados | ConvertTo-Json)

        Verificar ($status -eq 404) "Esperado HTTP 404."
    }

    # ========================================
    # CRIACAO
    # ========================================

    Etapa "14 - Criar ocorrencia sem animal" {
        $script:ocorrencia1 = Enviar `
            $ocorrenciasUrl $tutorHeaders "Post" `
            (DadosOcorrencia "A - Sem animal")

        Verificar ($null -ne $ocorrencia1.id) "ID ausente."
        Verificar ($null -eq $ocorrencia1.animalId) "Animal indevido."
        Verificar ($ocorrencia1.status -eq "PENDENTE") "Status incorreto."

        Write-Host "Protocolo A: $($ocorrencia1.protocolo)"
    }

    Etapa "15 - Criar ocorrencia com animal proprio" {
        $dados = DadosOcorrencia "B - Com animal"
        $dados.animalId = $animal.id

        $script:ocorrencia2 = Enviar `
            $ocorrenciasUrl $tutorHeaders "Post" $dados

        Verificar ($null -ne $ocorrencia2.id) "ID ausente."
        Verificar ($ocorrencia2.animalId -eq $animal.id) "Animal incorreto."
        Verificar ($ocorrencia2.status -eq "PENDENTE") "Status incorreto."

        Write-Host "Protocolo B: $($ocorrencia2.protocolo)"
    }

    Etapa "16 - Protocolos validos e distintos" {
        Verificar `
            ($ocorrencia1.protocolo -match '^OC-\d{4}-\d{6}$') `
            "Protocolo A invalido."

        Verificar `
            ($ocorrencia2.protocolo -match '^OC-\d{4}-\d{6}$') `
            "Protocolo B invalido."

        Verificar `
            ($ocorrencia1.protocolo -ne $ocorrencia2.protocolo) `
            "Protocolos duplicados."
    }

    Etapa "17 - Historico inicial registrado" {
        foreach ($item in @($ocorrencia1, $ocorrencia2)) {
            $historico = @($item.historicos)

            Verificar ($historico.Count -eq 1) "Historico inicial incorreto."

            Verificar `
                ($historico[0].statusNovo -eq "PENDENTE") `
                "Status inicial do historico incorreto."
        }
    }

    # ========================================
    # CONSULTAS DO TUTOR
    # ========================================

    Etapa "18 - Tutor visualiza as duas ocorrencias" {
        $script:minhasOcorrencias = @(
            Consultar "$ocorrenciasUrl/my" $tutorHeaders
        )

        $ids = @($minhasOcorrencias | ForEach-Object { $_.id })

        Verificar ($ocorrencia1.id -in $ids) "Ocorrencia A ausente."
        Verificar ($ocorrencia2.id -in $ids) "Ocorrencia B ausente."
    }

    Etapa "19 - Detalhamento correto do tutor" {
        $detalhe = Consultar `
            "$ocorrenciasUrl/my/$($ocorrencia2.id)" $tutorHeaders

        Verificar ($detalhe.id -eq $ocorrencia2.id) "ID incorreto."
        Verificar ($detalhe.animal.id -eq $animal.id) "Animal incorreto."

        Verificar `
            ($detalhe.protocolo -eq $ocorrencia2.protocolo) `
            "Protocolo incorreto."
    }

    Etapa "20 - Ocorrencia inexistente retorna 404" {
        $status = ObterStatus `
            "$ocorrenciasUrl/my/$idInexistente" $tutorHeaders

        Verificar ($status -eq 404) "Esperado HTTP 404."
    }

    # ========================================
    # CONSULTAS ADMINISTRATIVAS
    # ========================================

    Etapa "21 - Pesquisa administrativa por protocolo" {
        $resultado = Consultar `
            "$adminOcorrenciasUrl`?search=$($ocorrencia1.protocolo)" `
            $adminHeaders

        $ids = @($resultado.data | ForEach-Object { $_.id })

        Verificar ($ocorrencia1.id -in $ids) "Ocorrencia nao encontrada."
    }

    Etapa "22 - Filtro administrativo por status" {
        $resultado = Consultar `
            "$adminOcorrenciasUrl`?status=PENDENTE&search=$($ocorrencia1.protocolo)" `
            $adminHeaders

        Verificar ($resultado.total -eq 1) "Resultado incorreto."

        Verificar `
            ($resultado.data[0].status -eq "PENDENTE") `
            "Filtro de status incorreto."
    }

    Etapa "23 - Filtro administrativo por tipo" {
        $resultado = Consultar `
            "$adminOcorrenciasUrl`?tipoId=$($tipo.id)&search=$($ocorrencia2.protocolo)" `
            $adminHeaders

        Verificar ($resultado.total -eq 1) "Resultado incorreto."

        Verificar `
            ($resultado.data[0].tipoOcorrenciaId -eq $tipo.id) `
            "Filtro de tipo incorreto."
    }

    Etapa "24 - Detalhamento administrativo" {
        $detalhe = Consultar `
            "$adminOcorrenciasUrl/$($ocorrencia2.id)" $adminHeaders

        Verificar ($detalhe.id -eq $ocorrencia2.id) "ID incorreto."
        Verificar ($null -ne $detalhe.tutor.id) "Tutor ausente."
        Verificar ($detalhe.animal.id -eq $animal.id) "Animal incorreto."
    }

    # ========================================
    # ISOLAMENTO ENTRE TUTORES
    # ========================================

    $idsProprios = @(
        $minhasOcorrencias | ForEach-Object { $_.id }
    )

    $listaAdmin = Consultar `
        "$adminOcorrenciasUrl`?page=1&limit=50" $adminHeaders

    $externa = $listaAdmin.data |
        Where-Object { $_.id -notin $idsProprios } |
        Select-Object -First 1

    if ($externa) {
        Etapa "25 - Tutor nao consulta ocorrencia de outro tutor" {
            $status = ObterStatus `
                "$ocorrenciasUrl/my/$($externa.id)" $tutorHeaders

            Verificar ($status -eq 404) "Esperado HTTP 404."
        }

        $detalheExterno = Consultar `
            "$adminOcorrenciasUrl/$($externa.id)" $adminHeaders

        if ($detalheExterno.animalId -and
            $detalheExterno.animalId -notin @($animais.id)) {

            Etapa "26 - Animal de outro tutor rejeitado" {
                $dados = DadosOcorrencia "Vinculo nao autorizado"
                $dados.animalId = $detalheExterno.animalId

                $status = ObterStatus `
                    $ocorrenciasUrl $tutorHeaders "Post" `
                    ($dados | ConvertTo-Json)

                Verificar ($status -eq 404) "Esperado HTTP 404."
            }
        }
        else {
            Ignorar "26 - Animal externo indisponivel"
        }
    }
    else {
        Ignorar "25 - Ocorrencia externa indisponivel"
        Ignorar "26 - Animal externo indisponivel"
    }

    # ========================================
    # GERENCIAMENTO E HISTORICO
    # ========================================

    Etapa "27 - Tutor nao altera status administrativo" {
        $status = ObterStatus `
            "$adminOcorrenciasUrl/$($ocorrencia1.id)/status" `
            $tutorHeaders "Patch" '{"status":"EM_ANALISE"}'

        Verificar ($status -eq 403) "Esperado HTTP 403."
    }

    Etapa "28 - Tutor nao adiciona atualizacao administrativa" {
        $status = ObterStatus `
            "$adminOcorrenciasUrl/$($ocorrencia1.id)/updates" `
            $tutorHeaders "Post" '{"observacao":"Teste"}'

        Verificar ($status -eq 403) "Esperado HTTP 403."
    }

    Etapa "29 - Admin altera status para EM_ANALISE" {
        $resultado = Enviar `
            "$adminOcorrenciasUrl/$($ocorrencia1.id)/status" `
            $adminHeaders "Patch" @{
                status = "EM_ANALISE"
                observacao = "$marca - Analise"
            }

        Verificar ($resultado.status -eq "EM_ANALISE") "Status incorreto."
    }

    Etapa "30 - Alteracao para mesmo status rejeitada" {
        $status = ObterStatus `
            "$adminOcorrenciasUrl/$($ocorrencia1.id)/status" `
            $adminHeaders "Patch" '{"status":"EM_ANALISE"}'

        Verificar ($status -eq 400) "Esperado HTTP 400."
    }

    Etapa "31 - Admin registra atualizacao" {
        $resultado = Enviar `
            "$adminOcorrenciasUrl/$($ocorrencia1.id)/updates" `
            $adminHeaders "Post" @{
                observacao = "$marca - Atualizacao"
            }

        Verificar `
            ($resultado.observacao -eq "$marca - Atualizacao") `
            "Atualizacao incorreta."

        Verificar `
            ($resultado.statusNovo -eq "EM_ANALISE") `
            "Atualizacao alterou o status indevidamente."
    }

    Etapa "32 - Resolucao sem conclusao rejeitada" {
        $status = ObterStatus `
            "$adminOcorrenciasUrl/$($ocorrencia1.id)/status" `
            $adminHeaders "Patch" '{"status":"RESOLVIDA"}'

        Verificar ($status -eq 400) "Esperado HTTP 400."
    }

    Etapa "33 - Resolver primeira ocorrencia" {
        $resultado = Enviar `
            "$adminOcorrenciasUrl/$($ocorrencia1.id)/status" `
            $adminHeaders "Patch" @{
                status = "RESOLVIDA"
                observacao = "$marca - Conclusao"
            }

        Verificar ($resultado.status -eq "RESOLVIDA") "Status incorreto."
        Verificar ($null -ne $resultado.resolvidaEm) "Data ausente."

        Verificar `
            ($resultado.conclusao -eq "$marca - Conclusao") `
            "Conclusao incorreta."
    }

    Etapa "34 - Historico administrativo completo" {
        $historico = @(
            Consultar `
                "$adminOcorrenciasUrl/$($ocorrencia1.id)/history" `
                $adminHeaders
        )

        $registrados = @(
            $historico | ForEach-Object { $_.statusNovo }
        )

        $esperados = @(
            "PENDENTE",
            "EM_ANALISE",
            "EM_ANALISE",
            "RESOLVIDA"
        )

        Verificar `
            (($registrados -join ",") -eq ($esperados -join ",")) `
            "Sequencia do historico incorreta."
    }

    Etapa "35 - Tutor visualiza resolucao e historico" {
        $detalhe = Consultar `
            "$ocorrenciasUrl/my/$($ocorrencia1.id)" $tutorHeaders

        Verificar ($detalhe.status -eq "RESOLVIDA") "Status incorreto."

        Verificar `
            ($detalhe.conclusao -eq "$marca - Conclusao") `
            "Conclusao ausente."

        Verificar `
            (@($detalhe.historicos).Count -eq 4) `
            "Historico incompleto."
    }

    Etapa "36 - Encerrar segunda ocorrencia de teste" {
        $resultado = Enviar `
            "$adminOcorrenciasUrl/$($ocorrencia2.id)/status" `
            $adminHeaders "Patch" @{
                status = "RESOLVIDA"
                observacao = "$marca - Encerramento do teste"
            }

        Verificar ($resultado.status -eq "RESOLVIDA") "Status incorreto."
    }
}
catch {
    Write-Host ""
    Write-Host "EXECUCAO INTERROMPIDA" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Yellow

    if ($script:reprovados -eq 0) {
        $script:reprovados++
    }
}
finally {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host " RESULTADO FINAL - RF03" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan

    Write-Host "Identificacao: $marca"

    if ($ocorrencia1) {
        Write-Host "Protocolo A: $($ocorrencia1.protocolo)"
    }

    if ($ocorrencia2) {
        Write-Host "Protocolo B: $($ocorrencia2.protocolo)"
    }

    Write-Host "Aprovados: $script:aprovados" -ForegroundColor Green
    Write-Host "Reprovados: $script:reprovados" -ForegroundColor Red
    Write-Host "Ignorados: $script:ignorados" -ForegroundColor Yellow
    Write-Host "Total planejado: 36"

    Remove-Variable adminHeaders, tutorHeaders `
        -ErrorAction SilentlyContinue
}

if ($script:reprovados -gt 0) {
    exit 1
}

if ($script:ignorados -gt 0) {
    Write-Host "Testes executados passaram. Existem cenarios pendentes." `
        -ForegroundColor Yellow
}
else {
    Write-Host "Todos os testes passaram!" -ForegroundColor Green
}

exit 0