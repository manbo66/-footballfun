package com.doge.footballhub

import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.URL
import java.util.Calendar
import javax.net.ssl.HttpsURLConnection
import org.json.JSONException
import org.json.JSONObject

// Only pre-defined league queries. No caller-supplied URL or headers.
internal object SinaStandings {
    private val types = mapOf("eng.1" to 4, "esp.1" to 2, "ita.1" to 1, "ger.1" to 3, "fra.1" to 5)
    private val route = Regex("/api/standings/([a-z]{3}[.]1)/([0-9]{4})")
    private const val ENDPOINT = "https://api.sports.sina.com.cn/?p=sports&s=sport_client&a=index&_sport_t_=football&_sport_s_=opta&_sport_a_=teamOrder&use_type=group"
    private const val MAX_BYTES = 512 * 1024

    private fun response(code: Int, body: ByteArray = byteArrayOf()) = WebResourceResponse(
        "application/json", "utf-8", code, if (code == 200) "OK" else "Unavailable",
        mapOf("Cache-Control" to "no-store"), ByteArrayInputStream(body)
    )

    fun load(path: String): WebResourceResponse {
        val match = route.matchEntire(path) ?: return response(404)
        val type = types[match.groupValues[1]] ?: return response(404)
        val year = match.groupValues[2].toInt()
        val now = Calendar.getInstance().get(Calendar.YEAR)
        if (year !in (now - 1)..now) return response(400)
        return try {
            val connection = URL("$ENDPOINT&type=$type&season=$year").openConnection() as HttpsURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.useCaches = false
                connection.connectTimeout = 1400
                connection.readTimeout = 1600
                val status = connection.responseCode
                if (status != 200) return response(if (status in 400..599) status else 502)
                val out = ByteArrayOutputStream()
                connection.inputStream.use { stream ->
                    val buffer = ByteArray(8192)
                    while (true) {
                        val count = stream.read(buffer)
                        if (count < 0) break
                        if (out.size() + count > MAX_BYTES) return response(502)
                        out.write(buffer, 0, count)
                    }
                }
                val bytes = out.toByteArray()
                val result = JSONObject(String(bytes, Charsets.UTF_8)).getJSONObject("result")
                if (result.getJSONObject("status").getInt("code") != 0 || result.getJSONObject("data").getJSONArray("").length() == 0) return response(502)
                response(200, bytes)
            } finally {
                connection.disconnect()
            }
        } catch (_: IOException) {
            response(503)
        } catch (_: JSONException) {
            response(502)
        }
    }
}
