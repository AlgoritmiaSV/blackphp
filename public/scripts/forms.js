/**
 * Funciones para el control de formularios
 * Date-time: 2017-09-24 16:31
 * 
 * @author Edwin Fajardo
 */

build_selectors = function () {
    entrySelectors = 0;
    $(".data_selector:not(.select2-hidden-accessible)").each(function () {
        let selector = $(this);
        if (selector.hasClass("entry_selector")) {
            entrySelectors++;
        }
        if ($(window).width() < 900) {
            selector.data("width", "100%");
        }
        let data = json[selector.data("source")] ?? json?.data[selector.data("source")];
        if (data != null) {
            if (selector.data("search") || selector.data("default") == "none") {
                item = $(document.createElement("option"));
                item.appendTo(selector);
            }
            let language = $("html").first().attr("lang");
            let select_params = {
                data: data,
                dropdownAutoWidth: true,
                placeholder: selector.data("placeholder") || "",
                width: selector.data("width") || "fit-content",
                language: language
            }
            if (selector.data("placeholder") && !selector.attr("required")) {
                select_params.allowClear = true;
            }
            if (!selector.data("search")) {
                select_params.minimumResultsForSearch = Infinity;
            }
            if (data[0] && data[0].description) {
                select_params.templateResult = function (itemData) {
                    let htmlItem = $(document.createElement("div"));
                    htmlItem.html(itemData.text);
                    let description = $(document.createElement("div"));
                    description.addClass("item-description");
                    description.html(itemData.description);
                    description.appendTo(htmlItem);
                    return htmlItem;
                }
                select_params.escapeMarkup = function (m) { return m; }
            }
            selector.select2(select_params);
            if (selector.data("value") != null) {
                selector.val(selector.data("value"));
                selector.trigger('change.select2');
            }
        }
    });
    if (entrySelectors > 0) {
        $(".entry_selector").trigger("change");
    }
}

/**
 * JSON de items de tablas de detalle.
 * 
 * Solución al problema de máxima cantidad de campos en FormData. Se seriaizan únicamente
 * las tablas detalle que contienen el atributo data-field
 */
function buildItemsJSON() {
    // Find all tbody containers
    const containers = document.querySelectorAll("tbody.items_container[data-field]");

    containers.forEach(container => {
        const hiddenFieldId = container.getAttribute("data-field");
        const hiddenField = document.getElementById(hiddenFieldId);
        const rows = container.querySelectorAll("tr");
        const data = [];

        rows.forEach(tr => {
            const rowObj = {};
            const fields = tr.querySelectorAll("input[data-name], select[data-name], textarea[data-name]");

            fields.forEach(field => {
                const key = field.getAttribute("data-name");
                let value;

                if (field.tagName.toLowerCase() === "select") {
                    value = field.value;
                } else {
                    value = field.value;
                }

                rowObj[key] = value;
            });

            data.push(rowObj);
        });

        if (hiddenField) {
            hiddenField.value = JSON.stringify(data);
        }
    });
}

$(function () {
    // Obtener el identificador de envío de formulario, y asignar cero en caso de que no exista
    if (localStorage.getItem("submissionId") === null) {
        localStorage.setItem("submissionId", "0");
    }

    new_item_row = $(".item_row").first().clone(true);
    json = [];

    action_module = "index";
    if (url.module != null && url.module != "") {
        action_module = url.module;
    }

    /** Cuando en la página sólo hay un formulario, y éste tiene una propiedad data-module
     * Se establecerá action_module en ese parámetro
     */
    if ($("#main_content form").length == 1 && $("#main_content form").data("module") != null) {
        action_module = $("#main_content form").data("module");
    }

    $("#main_content").has(".form_content").addClass("form_main_content");

    /* Get form data */
    $.ajax({
        method: "POST",
        url: action_module + "/load_form_data/",
        data: url,
        dataType: "json"
    })
        .done(function (json_data) {
            json = json_data;

            /* Items */
            if (json.items) {
                $(".items_container").each(function () {
                    var container = $(this);
                    if (json.items[container.data("source")] && json.items[container.data("source")].length > 0) {
                        var _template = container.find("tr").first().clone(true);
                        container.find("tr:first").first().remove();
                        row_count = 0;
                        $.each(json.items[container.data("source")], function (index, value) {
                            /* Prepare */
                            var _tr = _template.clone(false);
                            _tr.find(".date_input").each(set_date_picker);
                            _tr.find("input").on("keypress", input_keypress);

                            build_autocomplete(_tr);
                            /* Fill */
                            _tr.find(".row_number").val(row_count);
                            _tr.find(".row_count").text(++row_count);
                            _tr.find(".row_available").text(value.available);
                            _tr.find(".row_quantity").val(value.quantity);
                            //_tr.find(".row_price").val(value.price);
                            $.each(value, function (v_index, v_value) {
                                _tr.find("input." + v_index).val(v_value);
                                _tr.find("textarea." + v_index).val(v_value);
                                _tr.find("select." + v_index).data("value", v_value);
                                _tr.find("span." + v_index).text(v_value);
                                _tr.find("div." + v_index).text(v_value);
                                _tr.find('input:checkbox.' + v_index).attr("checked", true);
                            });

                            // Solución temporal para editar cotizaciones y ventas
                            if (value.data_sale_price && value.data_nvat_price) {
                                _tr.find(".sale_price").attr("data-sale_price", value.data_sale_price);
                                _tr.find(".sale_price").attr("data-nvat_price", value.data_nvat_price);
                            }

                            // calc_row_total(_tr);
                            container.append(_tr);
                            _tr.find("input").first().trigger("focus");

                            /** 
                             * Valores parciales
                             * 
                             * Normalmente los inputs no muestran el texto completo de un ítem
                             * si es demasiado largo, por lo que se agrega un div antes del input
                             * para mostrar el valor completo.
                             */
                            _tr.find(".complete_value").on("click", complete_click);
                            _tr.find(".complete_value").css("display", "block");
                            _tr.find(".partial_value").hide();
                            _tr.find(".partial_value").on("blur", partial_blur);
                            _tr.find(".partial_value").on("change", partial_change);

                            /* Generics */
                            _tr.find(".row_generics").text("");

                            /** Cálculo de períodos */
                            if (typeof (calculatePeriod) == 'function') {
                                calculatePeriod();
                            }
                        });
                        if (row_count > 1) {
                            $(".delete_row_icon").css({
                                "visibility": "visible"
                            });
                        }
                    }
                });
            }

            /**
             * Datos predeterminados en formularios
             * 
             * Datos predeterminados en inputs, select, textarea, radio, checkbox y spans
             */
            if (json.update || json.data?.formData) {
                let formData = json.update ?? json.data.formData;
                $(".update_input").each(function () {
                    if (formData[$(this).attr("name")]) {
                        $(this).val(formData[$(this).attr("name")]);
                        $(this).data("value", formData[$(this).attr("name")]);
                    }
                    if ($(this).data("cat_source") != null) {
                        $(this).data("default_value", formData[$(this).attr("name")]);
                        $(this).data("default_cat", formData[$($(this).data("cat_source")).attr("name")]);
                    }
                });
                $(".update_radio").each(function () {
                    if (formData[$(this).attr("name")] == $(this).attr("value")) {
                        $(this).attr("checked", "checked");
                    }
                    else {
                        $(this).removeAttr("checked");
                    }
                });
                $(".update_ucheck").each(function () {
                    if (parseInt(formData[$(this).attr("name")]) == 1) {
                        $(this).attr("checked", "checked");
                    }
                    else {
                        $(this).removeAttr("checked");
                    }
                });
                $(".update_text").each(function () {
                    $(this).text(formData[$(this).data("id")]);
                });
            }
            $(".age_input").trigger("change");

            /* Multiple checks */
            if (json.check || json.data?.check) {
                let checks = json.check ?? json.data.check;
                $(".update_check").each(function () {
                    var check = $(this);
                    if (checks[check.data("source")]) {
                        var checked = false;
                        $.each(checks[check.data("source")], function (index, value) {
                            if (value.id == check.attr("value")) {
                                check.attr("checked", "checked");
                                checked = true;
                            }
                        });
                        if (!checked) {
                            check.removeAttr("checked");
                        }
                    }
                });
            }

            /* Form Pagination */
            if (json.found_rows != null) {
                let current_page = 0;
                let page_size = json.page_size || 100;
                if (url.options.page == null) {
                    current_page = json.found_rows > 0 ? 1 : 0;
                }
                else {
                    current_page = url.options.page;
                }
                $('.pagination').jqPagination({
                    paged: function (page) {
                        if (page != url.options["page"]) {
                            url.options["page"] = page;
                            goto_url();
                        }
                    },
                    max_page: Math.ceil(json.found_rows / page_size),
                    current_page: current_page,
                    page_string: "{current_page} / {max_page}"
                });
            }

            /* selectors */
            build_selectors();
            build_autocomplete();

            // Calculando totales de las tablas si hubieren
            // calc_bill_total();
            if (typeof (PerformTableCalculation) == "function") {
                setTimeout(PerformTableCalculation, 200);
            }

            /* Unique selection */
            $(".unique_selection").on("change", function () {
                setTimeout(unique_selection, 500);
            });
            unique_selection();
            $("textarea").trigger("input");
        })
        .fail(function () {
        })
        .always(function () {
        });

    /* sending a form */
    close_dialog = null;
    add_selector = null;
    last_form = null;
    //Flag to prevent duplicate submission 
    duplicate = false;

    form_on_submit = function (e) {
        e.preventDefault();
        if (duplicate) {
            return false;
        }
        else {
            duplicate = true;
            setTimeout(function () {
                duplicate = false;
            }, 5000);
        }
        if (!validate()) {
            return false;
        }
        var action = $(this).attr("action") || "save";

        // Preparando valores
        $(this).find(".date_input").each(function () {
            $(this).data("value", $(this).val());
            $(this).val($.datepicker.formatDate("yy-mm-dd", $(this).datepicker("getDate")));
        });
        buildItemsJSON();

        var form_data = new FormData(this);

        //Agregar identificador de envío al formulario
        if ($(this).hasClass("localStorageForm")) {
            var submissionId = parseInt(localStorage("submissionId"));
            form_data.append("submissionId", submissionId);
            submissionId++;
            localStorage.setItem("submissionId", submissionId.toString());
        }

        first_input = $(this).find("input").not(".current_page").first();
        div_sending = $(this).siblings(".sending");
        div_success = $(this).siblings(".success");
        div_error = $(this).siblings(".error");
        div_sending.show();
        if (div_sending.length && div_sending.offset() !== undefined) {
            $(window).scrollTop(div_sending.offset().top);
        }
        close_dialog = $(this).data("close_dialog");
        add_selector = $(this).data("selector");
        last_form = $(this);
        if ($(this).data("module") != null) {
            action_module = $(this).data("module");
        }
        var ajax_options = {
            'xhr': function () {
                var xhr = new window.XMLHttpRequest();
                xhr.upload.addEventListener("progress", function (evt) {
                    if (evt.lengthComputable) {
                        var percentComplete = ((evt.loaded / evt.total) * 100);
                        $(".progress-bar").width(percentComplete + '%');
                        $(".progress-bar").html(percentComplete + '%');
                    }
                }, false);
                return xhr;
            },
            'beforeSend': function () {
                $(".progress-bar").width('0%');
                $(".progress-bar").html('0%');
            },
            'method': "POST",
            'url': action_module + "/" + action + "/",
            'data': form_data,
            'dataType': "json",
            'processData': false,
            'contentType': false
        };
        $.ajax(ajax_options)
            .done(function (json) {
                if (json.message) {
                    Swal.fire({
                        'title': json.title,
                        'html': json.message,
                        'icon': (json.success ? (json.severity && json.severity == "warning" ? "warning" : "success") : "error"),
                        'didDestroy': function () {
                            first_input.focus();

                            // Acciones después de alerta
                            if (json.actions.reload) {
                                location.reload();
                            }
                            if (json.actions.print && json.actions.print != null && json.actions.print != "") {
                                $(".form_body").printThis();
                                $(".reload_button").show()
                                $(".reload_button").siblings().hide()
                            }
                            if (json.actions.redirect && json.actions.redirect != null && json.actions.redirect != "") {
                                reset_last_form(json);
                                if (json.actions.redirect == 'back') {
                                    history.back();
                                }
                                else {
                                    location.href = json.actions.redirect;
                                }
                            }
                        },
                        'confirmButtonText': json.accept || 'Accept'
                    });
                } else {
                    if (json.actions.redirect && json.actions.redirect != null && json.actions.redirect != "") {
                        reset_last_form(json);
                        if (json.actions.redirect == 'back') {
                            history.back();
                        }
                        else {
                            location.href = json.actions.redirect;
                        }
                    }
                    else if (json.actions.reload) {
                        location.reload();
                    }
                    else if (json.actions.print && json.actions.print != null && json.actions.print != "") {
                        if (json.data != null) {
                            $.each(json.data, function (index, value) {
                                $("." + index).html(value)
                            });
                        }
                        print_header = null;
                        if ($(".print_header").length) {
                            print_header = $(".print_header").html();
                        }
                        print_footer = null;
                        if ($(".print_footer").length) {
                            print_footer = $(".print_footer").html();
                        }
                        let printContainer = $(json.actions.print);
                        printContainer.printThis({
                            'loadCSS': $(this).data("css") || "",
                            'header': print_header,
                            'footer': print_footer,
                            'afterPrint': printContainer.data("afterprint") == "reload" ? function () {
                                location.reload();
                            } : null
                        });
                        reset_last_form(json);
                    }
                }

                // Resultado exitoso o error
                if (json.success) {
                    success(json, div_success);
                }
                else {
                    fail(div_error);
                }
            })
            .fail(function () {
                fail(div_error);
            })
            .always(function () {
                div_sending.hide();
                $(".date_input").each(function () {
                    if ($(this).data("value") != null) {
                        $(this).val($(this).data("value"));
                        $(this).removeAttr("data-value");
                    }
                });
            });
    }
    $("form").on("submit", form_on_submit);

    $("form .cancel_button").on("click", function () {
        var reset_location = $(this).closest("form").data("reset");
        if (reset_location) {
            $(".form_content").css({
                "opacity": "0.1",
                "transform": "scale(0.1)"
            });
            history.back();
        }
    });

    $(".close_form").on("click", function (e) {
        e.preventDefault();
        $(".form_content").css({
            "opacity": "0.1",
            "transform": "scale(0.1)"
        });
        history.back();
    });

    /* Validations */
    function validate() {
        return true;
    }

    /* On success */
    function success(json_result, div_success) {
        div_success.fadeIn();
        if (add_selector != null) {
            let item = json_result.data;
            source = $("#" + add_selector).data("source");
            json[source][json[source].length] = item;
            $("#" + add_selector).select2({ "data": json[source] });
            $("#" + add_selector).val(item.id).trigger("change");
        }
        if (close_dialog != null && !json_result.reload_after) {
            $("#" + close_dialog).dialog("close");
            close_dialog = null;
        }
        else {
            setTimeout(function () {
                div_success.fadeOut("slow");
            }, 5000);
        }
        reset_last_form(json_result);
    }

    /* On fail */
    function fail(div_error) {
        div_error.fadeIn();
        setTimeout(function () {
            div_error.fadeOut("slow");
        }, 5000);
    }

    $(".details_table input").on("keypress", input_keypress);

    /**
     * 
     * @param {object} e Evento de Javascript
     * @returns void
     */
    function input_keypress(e) {
        if (e.which == 13) {
            var tbody = $(this).closest("tbody");
            if (tbody.is(".locked_tbody")) {
                return false;
            }
            if ($(this).closest("tr").is(':last-child')) {

                /* Comprobación de número de filas */
                var max_items = tbody.data("max_items");
                if (max_items != null && max_items != 0 && tbody.find("tr").length >= max_items) {
                    return false;
                }
                /* Fin de omprobación de número de filas */

                var last_price = $(this).closest("tr").find(".row_price");
                last_price.removeAttr("data-sale_price");
                last_price.removeAttr("data-nvat_price");
                var last_product = $(this).closest("tr").find(".row_product_name");
                if (last_product.val() == "") {
                    last_product.trigger("focus");
                    return false;
                }
                if (last_price.val() == "") {
                    last_price.trigger("focus");
                    return false;
                }
                $(this).closest("tr").find(".data_selector").each(function () {
                    $(this).select2("destroy");
                });
                var _tr = $(this).closest("tr").clone();
                tbody.append(_tr);
                /* Prepare row */
                _tr.find(".row_count").text(tbody.find("tr").length);
                _tr.find("input").first().trigger("focus");
                _tr.find("input").val('');
                _tr.find("textarea").val('');
                _tr.find(".row_number").val(tbody.find("tr").length - 1);
                _tr.find(".clearable").text("");
                _tr.find(".date_input").each(set_date_picker);
                _tr.find("input").on("keypress", input_keypress);
                _tr.find(".row_quantity, .row_price").on("change", function () {
                    // calc_row_total($(this));
                    // calc_bill_total();
                });
                _tr.find(".row_total").find("span").text("0.00");
                // _tr.find(".delete_row_icon").on("click", delete_row_click);
                tbody.find(".delete_row_icon").css({
                    "visibility": "visible"
                });
                _tr.find(".complete_value").text("");
                _tr.find(".complete_value").on("click", complete_click);
                _tr.find(".partial_value").show();
                _tr.find(".partial_value").on("blur", partial_blur);
                _tr.find(".partial_value").on("change", partial_change);
                _tr.find(".row_generics").text("");
                _tr.find(".local_code").on("change", search_by_code);
                build_autocomplete(_tr);
                build_selectors();
            }
            return false;
        }
    }

    /* Autocomplete */
    build_autocomplete = function (element = $("body")) {
        element.find(".list_input").each(function () {
            var list_input = $(this);
            var labeled_source = json[list_input.data("source")].map(function (item) {
                if (item.label == null)
                    item.label = item.text;
                return item;
            });
            var list_format = list_input.data("list_format") || "label";
            list_input.autocomplete({
                source: labeled_source,
                select: function (event, ui) {
                    if (ui.item.id || ui.item.local_code) {
                        var _tr = $(this).closest(".autocomplete_container");
                        if (_tr.length == 0) {
                            _tr = $(this).closest("tr");
                        }
                        $.each(ui.item, function (v_index, v_value) {
                            _tr.find("input." + v_index).val(v_value);
                            _tr.find("textarea." + v_index).val(v_value);
                            _tr.find("select." + v_index).data("value", v_value);
                            _tr.find("span." + v_index).text(v_value);
                        });
                        if (url.module == 'Sales' && bill_type == 2) {
                            _tr.find(".sale_price").val(ui.item.nvat_price);
                        }
                        if (ui.item.sale_price && ui.item.nvat_price) {
                            _tr.find(".sale_price").attr("data-sale_price", ui.item.sale_price);
                            _tr.find(".sale_price").attr("data-nvat_price", ui.item.nvat_price);
                        }
                        _tr.find(".row_available").text(ui.item.quantity);
                        var row_quantity = _tr.find(".row_quantity").val();
                        if (row_quantity == "") {
                            _tr.find(".row_quantity").val(1);
                        }
                        //calc_row_total(_tr);
                        //calc_bill_total();

                        // Cálculo de totales (Solución temporal)
                        if (typeof (PerformTableCalculation) == "function") {
                            setTimeout(PerformTableCalculation, 200);
                        }

                        if (ui.item.combo_id) {
                            setTimeout(check_generic, 50, _tr, ui.item.combo_id);
                        }
                        else {
                            _tr.find(".row_generics").html("");
                        }
                    }
                },
                change: function (event, ui) {
                    if (!ui.item) {
                        $(this).val('');
                        $(this).trigger("change");
                    }
                },
                autoFocus: true
            });
            if (list_format == "label_and_quantity") {
                list_input.data("ui-autocomplete")._renderItem = function (ul, item) {
                    var li = $(document.createElement("li"));
                    var a = $(document.createElement("a"));
                    a.css('display', 'block');
                    a.html(item.label);
                    var span = $(document.createElement("span"));
                    span.css({
                        'display': 'inline-block',
                        'float': 'right',
                        'padding-left': '2px'
                    });
                    span.html(item.quantity);
                    span.appendTo(a);
                    a.appendTo(li);
                    return li.appendTo(ul);
                };
            }
            list_input.on("click", function () {
                $(this).trigger("select");
            });
        });
        element.find(".data_completion").each(function () {
            if (!$(this).data("source")) {
                return;
            }
            var labeled_source = json[$(this).data("source")].map(function (item) {
                if (item.label == null)
                    item.label = item.text;
                return item;
            });
            $(this).autocomplete({
                source: labeled_source,
                select: function (event, ui) {
                    var completion_id = $(this).data("id");
                    if (ui.item.id) {
                        $(".data_completion").each(function () {
                            if ($(this).data("id") == completion_id && $(this).data("field") && ui.item[$(this).data("field")]) {
                                $(this).val(ui.item[$(this).data("field")]);
                            }
                        });
                    }
                    else {
                        $(".data_completion").each(function () {
                            if ($(this).data("id") == completion_id && $(this).data("field")) {
                                $(this).val('');
                            }
                        });
                    }
                },
                change: function (event, ui) {
                    if (!ui.item) {
                        var completion_id = $(this).data("id");
                        $(".data_completion").each(function () {
                            if ($(this).data("id") == completion_id && $(this).data("field")) {
                                $(this).val('');
                            }
                        });
                    }
                },
                autoFocus: true
            });
            $(this).on("click", function () {
                $(this).trigger("select");
            });
        });
    }

    /* Classifier */
    $(".classifier_input").on("change", function () {
        $(".content_viewer").css("visibility", "hidden");
        $(".classifier_button").show();
        $(".print_button").hide();
        $(".data_search").hide();
    });

    $(".reload_button").on("click", function () {
        location.reload();
    });

    /* Go To URL */
    function goto_url() {
        if (url.method == null) {
            url.method = "Index";
        }
        href = url.module + "/" + url.method + "/";
        $.each(url.options, function (key, value) {
            if (value != null && value != 0 && value != '0') {
                href += key + "/" + value + "/";
            }
        });

        location.href = href;
    }

    function reset_last_form(json) {
        if (last_form != null && json.actions.reset) {
            last_form.trigger("reset");
            last_form.find(".data_selector").val('').trigger('change');
            last_form.find(".clearable").text("");
            last_form.find(".deletable").not(":first").remove();
        }
    }

    /* Code generator */
    $(".code_generator").on("change", function () {
        var object_data = $(this).select2("data")[0];
        var code_input = $($(this).data("code_input"));
        if (code_input.data("default_cat") != null && object_data.id == code_input.data("default_cat")) {
            code_input.val(code_input.data("default_value"));
        }
        else if (object_data.next != null) {
            code_input.val("" + (object_data.category_prefix || "") + object_data.next + (object_data.category_suffix || ""));
        }
    });

    $(".add_entry_button").on("click", function () {
        var container = $($(this).data("container"));
        var entry_container = $(this).data("entry") || ".form_entry";
        var last_entry = container.find(entry_container).last();
        last_entry.find(".data_selector").each(function () {
            $(this).data("value", $(this).val());
            $(this).select2("destroy");
        });
        var entry = last_entry.clone();
        container.append(entry);

        /* Prepare entry */
        entry.find(".entry_count").text(container.find(entry_container).length);
        entry.find("input").first().trigger("focus");
        entry.find("input, select, textarea").val('');
        entry.find(".date_input").each(set_date_picker);
        entry.find(".delete_entry_icon").on("click", delete_entry_click);
        entry.find(".extra_data").text("");
        $(".delete_entry_icon").css({
            "visibility": "visible"
        });
        build_autocomplete(entry);
        build_selectors();
        entry.find(".image-upload").each(function () {
            $(this).imageReader();
        });
        entry.find(".image-preview").html('');
    });

    function delete_entry_click(e) {
        e.preventDefault();
        delete_button = $(this);
        $.jAlert({
            'title': "Confirmar",
            'content': "¿Está seguro de que desea eliminar la entrada?",
            'theme': "red",
            'autofocus': '.jalert_cancel',
            'btns': [
                {
                    'text': 'Aceptar', 'closeAlert': true, 'theme': 'red', 'class': 'jalert_accept', 'onClick': function () {
                        delete_button.closest(".form_entry").remove();
                    }
                },
                { 'text': 'Cancelar', 'closeAlert': true, 'theme': 'darkgray', 'class': 'jalert_cancel' }
            ]
        });
    }
    $(".delete_entry_icon").on("click", delete_entry_click);

    /** 
     * Image uploader
     * Por el momento esta funcionalidad sólo se encuentra en combos
    */
    if ($('.input-images').length) {
        $('.input-images').imageUploader({
            'label': 'Arrastre aquí una imagen, o haga click para buscarla.',
            'maxFiles': 1
        });
    }

    /**
     * Unique selection
     * Validate unique selection for each value in several selectors
     */
    function unique_selection() {
        selected = [];
        $(".unique_selection").each(function () {
            selected[selected.length] = $(this).val();
        });
        $(".unique_selection option").each(function () {
            $(this).removeAttr("disabled");
        });
        $(".unique_selection").each(function () {
            selected_val = $(this).val();
            selector = $(this);
            selector.find("option").each(function () {
                if ($.inArray($(this).val(), selected) >= 0 && selected_val != $(this).val()) {
                    $(this).attr("disabled", true);
                }
            });
            selector.select2();
        });
    }
    /**
     * Selection of entries
     */
    $(".entry_selector").on("change", function (e) {
        var value = $(e.target).val();
        var hidden_entries = $(".hidden_entry, .no_entry_type_" + value);
        var visible_entries = $(".entry_type_" + value + ", .visible_entry:not(.no_entry_type_" + value + ")");
        if ($(this).data("target") != null) {
            var target = $($(this).data("target"));
            hidden_entries = target.find(".hidden_entry");
            visible_entries = target.find(".entry_type_" + value);
        }
        hidden_entries.hide();
        hidden_entries.find("input").each(function () {
            $(this).removeAttr("required");
        });
        hidden_entries.find("select").each(function () {
            $(this).removeAttr("required");
        });
        visible_entries.show();
        $(visible_entries).find("input").each(function () {
            if ($(this).data("required") != null) {
                $(this).attr("required", true);
            }
        });
        $(visible_entries).find("select").each(function () {
            if ($(this).data("required") != null) {
                $(this).attr("required", true);
            }
        });
        $(visible_entries).find(".notes").each(function () {
            $(this).css("height", "60px");
        });
    });
    $(".entry_selector").each(function () {
        var default_entries = $(".entry_type_" + $(this).data("default"));
        if ($(this).data("target") != null) {
            var target = $($(this).data("target"));
            default_entries = target.find(".entry_type_" + $(this).data("default"));
        }
        else {
            default_entries = $(".entry_type_" + $(this).data("default"));
        }
        default_entries.show();
    });

    //Textarea
    $('textarea').each(function () {
        min_height = 30;
        if (this.scrollHeight > this.style.height) {
            min_height = this.scrollHeight;
        }
        else {
            min_height = this.style.height;
        }
        if (min_height < 30) {
            min_height = 30;
        }
        this.setAttribute('style', 'height:' + min_height + 'px;');
    }).on('input', function () {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
    });

    //Age inputs
    $(".age_input").on("change", function () {
        if ($(this).val() == "") {
            return true;
        }
        date = $.datepicker.formatDate("yy-mm-dd", $(this).datepicker("getDate"));
        age_span = $(this).next("span");
        $.ajax({
            method: "GET",
            url: "Resources/AgeCalculation/" + date,
            dataType: "json"
        })
            .done(function (age_data) {
                if (age_data.data.age) {
                    age_span.text(age_data.data.age);
                }
            })
            .fail(function () {
            })
            .always(function () {
            });
    });

    /* Partial and complete values */
    partial_blur = function () {
        if ($(this).val().length > 0) {
            // Separación de código del resto del texto
            let complete_text = $(this).val().trim();
            let match = complete_text.match(/^\d+\s+(.*)$/);
            if (match) {
                complete_text = match[1];
            }
            // Fin de separación de código

            $(this).siblings(".complete_value").html(complete_text);
            $(this).siblings(".complete_value").css("display", "block");
            $(this).hide();
        }
    }
    $(".partial_value").on("blur", partial_blur);


    complete_click = function () {
        var partial_value = $(this).siblings(".partial_value").first();
        partial_value.show();
        partial_value.trigger("focus");
        partial_value.trigger("select");
        $(this).css("display", "none");
    }
    $(".complete_value").on("click", complete_click);

    partial_change = function () {
        $(this).siblings(".complete_value").text($(this).val());
        if ($(this).val().length == 0) {
            $(this).siblings(".complete_value").hide();
            $(this).show();
        }
    }
    $(".partial_value").on("change", partial_change);

    $(".image-upload").each(function () {
        $(this).imageReader();
    });

    /* Buscar por código */
    search_by_code = function () {
        var local_code = $(this).val().toLowerCase().trim();
        if (local_code == "") {
            return false;
        }
        local_code = local_code.replace("\r", "");
        var list_input = $(this).closest("tr").find(".list_input");
        var complete_value = $(this).closest("tr").find(".complete_value");
        var items = json[list_input.data("source")];
        $.each(items, function (index, value) {
            if (value.local_code?.toLowerCase() == local_code ||
                value.barcode?.toLowerCase() == local_code ||
                value.tax_code?.toLowerCase() == local_code) {
                list_input.val(value.text);
                list_input.data('ui-autocomplete')._trigger('select', 'autocompleteselect', { item: value });

                // Separación de código del resto del texto

                let complete_text = value.text.trim();

                // Regex: capture leading digits and the rest of the text
                let match = complete_text.match(/^\d+\s+(.*)$/);

                if (match) {
                    complete_text = match[1];
                }

                complete_value.html(complete_text);
                // Fin de separación de código

                if (list_input.hasClass("partial_value")) {
                    list_input.hide();
                    complete_value.show();
                }
            }
        });
    }
    $(".local_code").on("change", search_by_code);

    if ($(".details_table").length) {
        $(".data_search").on("keyup", function () {
            var string_value = $(this).val();
            $(".details_table tbody tr").not(".template").each(function () {
                found = false;
                $(this).find("td").each(function () {
                    if ($(this).text().toUpperCase().indexOf(string_value.toUpperCase()) >= 0) {
                        found = true;
                    }
                });
                if (found) {
                    $(this).show();
                }
                else {
                    $(this).hide();
                }
            });
        });
    }

    /**
     * Cálculo de intervalo de fechas
     * 
     * Obtiene la diferencia entre dos fechas desde dos imputs de clase intelval_start e
     * interval_end, respectivamente, y muestra de resultado en días.
     */
    $(".interval_start, .interval_end").on("change", function () {
        var start = $(".interval_start").datepicker("getDate");
        var end = $(".interval_end").datepicker("getDate");
        var days = "";
        if (start <= end) {
            days = (end - start) / 86400000 + 1;
        }
        $(".interval_count").text(days);
    });

    /**
     * Activar o desacrivar tablas, columnas o filas completas
     */
    $(".check_table").on("click", function (e) {
        e.preventDefault();
        var table_id = $(this).data("table");
        if (!table_id) {
            return false;
        }
        var checked = ($(this).data("status") == undefined || $(this).data("status") == "checked");
        $(this).data("status", checked ? "unchecked" : "checked");

        $("#" + table_id).find("input:checkbox:not(:disabled)").each(function () {
            $(this).attr("checked", !checked);
        });
        $("#" + table_id).find(".check_row").each(function () {
            $(this).data("status", checked ? "unchecked" : "checked");
        });
    });

    $(".check_row").on("click", function (e) {
        e.preventDefault();
        var checked = ($(this).data("status") == undefined || $(this).data("status") == "checked");
        $(this).data("status", checked ? "unchecked" : "checked");

        $(this).closest("tr").find("input:checkbox:not(:disabled)").each(function () {
            $(this).attr("checked", !checked);
        });
    });

    // Carga asíncrona de selectores de forma jerárquica
    $(".parent_selector").on("change", function () {
        let child = $("#" + $(this).data("child"));
        let parent_value = $(this).val();
        let source = child.data("source");
        if (child == null || source == null) {
            return false;
        }

        // Conservación de valor actual seleccionado de selector hijo
        child.data("value", child.val());

        if (child.data("resetmode") == "full") {
            child.find("option").remove();
        }
        else {
            child.find("option").not(":first").remove();
        }

        var current_module = "index";
        if (url.module != null && url.module != "") {
            current_module = url.module;
        }

        $.ajax({
            method: "POST",
            url: current_module + "/" + source + "/",
            data: { "parent_value": parent_value },
            dataType: "json"
        })
            .done(function (result) {
                $.each(result.data, function () {
                    var option = new Option(this.text, this.id);
                    child.append(option);
                });
                var language = $("html").first().attr("lang");
                var select_params = {
                    dropdownAutoWidth: true,
                    placeholder: child.data("placeholder") || "",
                    width: child.data("width") || "fit-content",
                    language: language
                }
                if (!child.data("search")) {
                    select_params.minimumResultsForSearch = Infinity;
                }
                child.select2(select_params);

                // Validando que el valor aún existe en la nueva lista de optiones
                // Check if any option has this value
                const childCurrentValue = child.data("value");
                const isValid = child.find("option").filter(function () {
                    return $(this).val() == childCurrentValue;
                }).length > 0;

                if (!isValid) {
                    child.val(child.find("option:first").val());
                }
            });
    });

    /* Botones para agregar parámetros en URL */
    $(".route_button").on("click", function () {
        $(this).parent().find("input, select").each(function () {
            url.options[$(this).data("identifier")] = $(this).val();
        });
        goto_url();
    });

    /** Comportamiento para formularios externos */
    $('.external_input').keypress(function (e) {
        if (e.which == 13) {
            e.preventDefault();
            $($(this).data("input")).val($(this).val());
            $($(this).data("form")).submit();
        }
    });
    $('.external_input').on("change", function (e) {
        $($(this).data("input")).val($(this).val());
    });
    $('.external_submit').on("click", function (e) {
        $($(this).data("form")).submit();
    });
});

function formDataToJSON(form_data) {
    const f = Array.from(form_data);
    const obj = f.reduce((o, [k, v]) => {
        let a = v, b, i,
            m = k.split('['),
            n = m[0],
            l = m.length;
        if (l > 1) {
            a = b = o[n] || [];
            for (i = 1; i < l; i++) {
                m[i] = (m[i].split(']')[0] || b.length) * 1;
                b = b[m[i]] = ((i + 1) == l) ? v : b[m[i]] || [];
            }
        }
        return { ...o, [n]: a };
    }, {});
    return obj;
}

/**
 * Reasignar eventos
 * 
 * Solución temporal para la reasignación de eventos de jQuery desde script no jQuery
 */
ReasignEventListeners = function (row) {
    let tr = $(row);
    // Valores parciales
    $(".partial_value").off("blur");
    $(".partial_value").on("blur", partial_blur);
    $(".partial_value").off("change");
    $(".partial_value").on("change", partial_change);

    // Valores completos
    $(".complete_value").off("click");
    $(".complete_value").on("click", complete_click);

    // Búsquedas por código
    $(".local_code").off("change");
    $(".local_code").on("change", search_by_code);

    tr.find(".date_input").each(set_date_picker);
}
