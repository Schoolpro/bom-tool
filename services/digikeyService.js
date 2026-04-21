const axios = require("axios")

let cachedToken = null
let tokenExpiresAt = 0

async function getAccessToken() {
  const now = Date.now()

  if (cachedToken && now < tokenExpiresAt) {
    return cachedToken
  }

  const clientId = process.env.DIGIKEY_CLIENT_ID
  const clientSecret = process.env.DIGIKEY_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("Missing DigiKey credentials in environment variables.")
  }

  let response

try {
  response = await axios.post(
    "https://api.digikey.com/v1/oauth2/token",
    new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }).toString(),
    {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      timeout: 10000,
    }
  )
} catch (error) {
  console.error("DigiKey token error:", error.response?.status, error.response?.data || error.message)
  throw error
}

  const accessToken = response.data.access_token

console.log("DigiKey token OK:", accessToken ? "YES" : "NO")

  const expiresIn = response.data.expires_in || 600

  cachedToken = accessToken
  tokenExpiresAt = now + (expiresIn - 60) * 1000

  return cachedToken
}

function normalizeProduct(responseData) {
  const product =
    responseData?.ExactMatches?.[0] ||
    responseData?.Products?.[0] ||
    null

  if (!product) return null

  const firstVariation = product.ProductVariations?.[0] || null

const mountingParam = (product.Parameters || []).find(
  (param) => String(param.ParameterText || "").toLowerCase() === "mounting type"
)


  return {
    digikeyPartNumber: firstVariation?.DigiKeyProductNumber || "",
    manufacturerPartNumber: product.ManufacturerProductNumber || "",
    manufacturer: product.Manufacturer?.Name || "",
    description: product.Description?.ProductDescription || "",
    packageType: firstVariation?.PackageType?.Name || "",
    mountingType: mountingParam?.ValueText || "",
    quantityAvailable: product.QuantityAvailable || "",
    unitPrice: product.UnitPrice || "",
    productUrl: product.ProductUrl || "",
    photoUrl: product.PhotoUrl || "",

    parameters: product.Parameters || [],
  }
}

async function lookupProductByMpn(mpn) {
  if (!mpn || !String(mpn).trim()) return null

  const token = await getAccessToken()

  let response

try {
response = await axios.post(
  "https://api.digikey.com/products/v4/search/keyword",
  {
    Keywords: mpn,
    Limit: 1,
    Offset: 0
  },
  {
    headers: {
      Authorization: `Bearer ${token}`,
      "X-DIGIKEY-Client-Id": process.env.DIGIKEY_CLIENT_ID,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    timeout: 10000
  }
)
} catch (error) {
  console.error("DigiKey product error:", mpn, error.response?.status, error.response?.data || error.message)
  throw error
}



const firstExactMatch = response.data?.ExactMatches?.[0] || null
const firstProduct = response.data?.Products?.[0] || null





return normalizeProduct(response.data)
}

module.exports = {
  getAccessToken,
  lookupProductByMpn,
}