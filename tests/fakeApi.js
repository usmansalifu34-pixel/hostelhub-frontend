// A small in-memory copy of the ElkaHub API, so tests never touch real data.
// If the backend's responses change, update this file to match.
import http from 'node:http'

export const CODE = '123456' // the emailed code is always this
const IMAGE =
  'data:image/svg+xml,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9" fill="#7aa"/></svg>')

export async function startFakeApi() {
  let users, products, requests, nextId
  const newId = () => (nextId++).toString(16).padStart(24, '0')
  const tokenFor = (user) => `token-${user._id}`
  const withoutPassword = ({ password, ...user }) => user

  function reset() {
    nextId = 1
    requests = []
    const vendor = (name, email, businessName, roomNum, isOpen) => ({
      _id: newId(), name, email, password: 'secret1', // 7 characters, like some older accounts
      role: 'vendor', status: 'verified',
      businessName, businessDescription: 'Hostel vendor', roomNum, isOpen,
    })
    users = [
      vendor('Ada', 'ada@test.com', "Ada's Snacks", 'B12', true),
      vendor('Tunde', 'tunde@test.com', 'Room 9 Gadgets', 'A4', false),
      vendor('Bisi', 'bisi@test.com', 'Mama T Kitchen', 'C7', true),
    ]
    users[0].whatsapp = '2348012345678'
    products = []
    addProducts(14) // one full page of 12, then 2 more
  }

  // Adds products from Ada: "Item 1", "Item 2"... The highest number is the newest.
  function addProducts(count) {
    for (let i = products.length + 1, end = products.length + count; i <= end; i++) {
      products.push({
        _id: newId(), name: `Item ${i}`, price: i * 1500, description: 'A test product',
        inStock: true, image: IMAGE, vendor: users[0]._id,
      })
    }
  }

  // Turns a sort like "-price,_id" into a compare function
  const compare = (sort) => (a, b) => {
    for (const field of sort.split(',')) {
      const key = field.replace('-', '')
      if (a[key] !== b[key]) return (a[key] < b[key] ? -1 : 1) * (field.startsWith('-') ? -1 : 1)
    }
    return 0
  }

  async function readBody(req) {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const raw = Buffer.concat(chunks)
    const type = req.headers['content-type'] || ''
    if (type.includes('json')) return JSON.parse(raw)
    if (!type.includes('multipart')) return {}
    const form = await new Response(raw, { headers: { 'content-type': type } }).formData()
    return Object.fromEntries(form)
  }

  // Returns [statusCode, body]
  function handle(route, path, query, body, authorization) {
    const ok = (data = {}) => [200, { success: true, ...data }]
    const fail = (status, msg) => [status, { success: false, statusCode: status, msg }]
    const byEmail = users.find((u) => u.email === body.email)
    const vendors = users.filter((u) => u.role === 'vendor' && u.status === 'verified').map(withoutPassword)

    switch (route) {
      case 'POST /auth/register':
        if (byEmail) return fail(409, 'Duplicate value entered for email field, please choose another value')
        if (body.password.length < 8) return fail(400, 'Invalid value for password')
        users.push({ _id: newId(), isOpen: false, ...body, status: 'unverified' })
        // Like the real API: the account is saved even when the email fails.
        return body.email.startsWith('nomail') ? fail(502, 'Could not send email, try again') : ok()
      case 'POST /auth/login':
        if (!byEmail) return fail(400, "User doesn't exist in database")
        if (byEmail.password !== body.password) return fail(400, 'Wrong password')
        return ok({ token: tokenFor(byEmail), user: { name: byEmail.name, role: byEmail.role } })
      case 'POST /auth/email/verify':
        if (body.code !== CODE) return fail(400, 'Invalid verification code')
        byEmail.status = 'verified'
        return ok({ token: tokenFor(byEmail) })
      case 'POST /auth/password/reset':
        return ok()
      case 'POST /auth/password/change':
        if (body.code !== CODE) return fail(400, 'Invalid verification code')
        if (body.UserPassword.length < 8) return fail(400, 'Password is too short')
        byEmail.password = body.UserPassword
        return ok({ token: tokenFor(byEmail) })
      case 'GET /vendor/vendors':
        return ok({ vendors: vendors.map(({ roomNum, email, whatsapp, ...vendor }) => vendor) })
      case 'GET /products': {
        const amount = Number(query.get('amount')) || 5
        const start = ((Number(query.get('page')) || 1) - 1) * amount
        const list = products
          .filter((p) => new RegExp(query.get('name') || '', 'i').test(p.name))
          .filter((p) => !query.get('vendorId') || p.vendor === query.get('vendorId'))
          .sort(compare(query.get('sort') || '_id'))
          .slice(start, start + amount)
        return ok({ products: list, nbHits: list.length })
      }
    }

    const product = products.find((p) => path === `/products/${p._id}`)
    if (route.startsWith('GET /products/')) {
      if (!product) return fail(404, "Product doesn't exist")
      return ok({ product: { ...product, vendor: { _id: product.vendor } } })
    }

    // Everything below needs a login
    const me = users.find((u) => authorization === `Bearer ${tokenFor(u)}`)
    if (!me) return fail(401, 'Invalid token')

    if (route === 'GET /vendor/vendors/rooms') return ok({ vendors })
    if (route === 'GET /auth/email/code') return ok()
    if (route === 'GET /vendor/profile') return ok({ profile: withoutPassword(me) })
    if (route === 'PATCH /vendor/profile') {
      Object.assign(me, body)
      return ok({ user: withoutPassword(me) })
    }
    if (route === 'POST /products') {
      if (body.name === 'Not subscribed') return fail(400, "User isn't subscribed")
      if (!body.image?.size) return fail(400, 'Please upload an image of your product')
      products.push({
        ...body, _id: newId(), price: Number(body.price), inStock: body.inStock === 'true', image: IMAGE, vendor: me._id,
      })
      return ok()
    }
    if (product && route.startsWith('PATCH')) {
      Object.assign(product, body, { price: Number(body.price), inStock: body.inStock === 'true', image: IMAGE })
      return ok()
    }
    if (product && route.startsWith('DELETE')) {
      products.splice(products.indexOf(product), 1)
      return ok()
    }
    return fail(404, 'Route not found')
  }

  const server = http.createServer(async (req, res) => {
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization,content-type',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE',
      'Content-Type': 'application/json',
    }
    if (req.method === 'OPTIONS') return res.writeHead(204, headers).end()

    const url = new URL(req.url, 'http://localhost')
    const route = `${req.method} ${url.pathname}`
    const body = await readBody(req)
    requests.push({ route, query: url.search, body })
    const [status, data] = handle(route, url.pathname, url.searchParams, body, req.headers.authorization)
    res.writeHead(status, headers).end(JSON.stringify(data))
  })

  reset()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

  return {
    url: `http://127.0.0.1:${server.address().port}`,
    reset,
    addProducts,
    tokenOf: (email) => tokenFor(users.find((u) => u.email === email)),
    idOf: (email) => users.find((u) => u.email === email)._id,
    requestsTo: (route) => requests.filter((r) => r.route.startsWith(route)),
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}
