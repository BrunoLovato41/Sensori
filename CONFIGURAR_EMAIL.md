# 📧 Configurar recebimento de emails no startup.sensoriai@gmail.com

Quando um cliente preencher o formulário "Solicitar Demonstração", você receberá **todos os dados** (nome, email, empresa, telefone, mensagem) no **startup.sensoriai@gmail.com**.

## Passos rápidos

### 1. Criar conta no Resend (gratuito)
- Acesse: https://resend.com
- Cadastre-se com seu email (pode usar startup.sensoriai@gmail.com)

### 2. Obter a chave da API
- No Resend: **API Keys** → **Create API Key**
- Copie a chave (começa com `re_`) — ela só aparece uma vez

### 3. Configurar o projeto
Na raiz do projeto, crie o arquivo `.env`:

```env
RESEND_API_KEY=re_sua_chave_aqui
CONTACT_EMAIL=startup.sensoriai@gmail.com
```

### 4. Reiniciar o servidor
```bash
npm run dev
```

### 5. Testar
Preencha o formulário de contato e verifique a caixa de entrada de **startup.sensoriai@gmail.com** (e a pasta de Spam).

---

## Emails que você recebe

Cada envio do formulário gera:
- **Para você (startup.sensoriai@gmail.com):** Nome, email, empresa, telefone e mensagem do cliente
- **Para o cliente:** Email de confirmação de que a mensagem foi recebida

## Deploy na Vercel

Em **Settings** → **Environment Variables**, adicione:
- `RESEND_API_KEY` = sua chave
- `CONTACT_EMAIL` = startup.sensoriai@gmail.com
